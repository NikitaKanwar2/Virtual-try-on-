import eventlet
eventlet.monkey_patch()
import base64
import cv2
import numpy as np
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_socketio import SocketIO, emit
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
import os

app = Flask(__name__)
CORS(app)
socketio = SocketIO(app, cors_allowed_origins="*", ping_timeout=120, ping_interval=20)

# Initialize MediaPipe Task Detectors
try:
    # Pose Detector (Main) - Using Lite with Segmentation for realistic body fitting
    pose_options = vision.PoseLandmarkerOptions(
        base_options=python.BaseOptions(model_asset_path='pose_landmarker_lite.task'),
        min_pose_detection_confidence=0.3,
        min_pose_presence_confidence=0.3,
        min_tracking_confidence=0.3,
        output_segmentation_masks=True) # Enabled for realistic clipping
    pose_detector = vision.PoseLandmarker.create_from_options(pose_options)
    
    # Face Detector (Fallback)
    face_options = vision.FaceDetectorOptions(
        base_options=python.BaseOptions(model_asset_path='face_detector.tflite'),
        min_detection_confidence=0.3)
    face_detector = vision.FaceDetector.create_from_options(face_options)
except Exception as e:
    print("Warning: Detectors failed to load.", e)
    pose_detector = None
    face_detector = None

def overlay_image_alpha(img, img_overlay, x, y, alpha_mask, body_mask=None):
    """Overlay img_overlay with alpha_mask, optionally clipped by body_mask."""
    try:
        y1, y2 = max(0, y), min(img.shape[0], y + img_overlay.shape[0])
        x1, x2 = max(0, x), min(img.shape[1], x + img_overlay.shape[1])
        y1o, y2o = max(0, -y), min(img_overlay.shape[0], img.shape[0] - y)
        x1o, x2o = max(0, -x), min(img_overlay.shape[1], img.shape[1] - x)
        
        if y1 >= y2 or x1 >= x2 or y1o >= y2o or x1o >= x2o: 
            return
        
        img_crop = img[y1:y2, x1:x2]
        img_overlay_crop = img_overlay[y1o:y2o, x1o:x2o]
        
        # Ensure alpha mask is float and same size as overlay crop
        alpha = alpha_mask[y1o:y2o, x1o:x2o].astype(float) / 255.0
        
        if body_mask is not None:
            # Body mask might be bigger/smaller than the crop, so we slice it exactly
            crop_body_mask = body_mask[y1:y2, x1:x2]
            # Ensure it matches alpha dimensions (sometimes off by 1 due to rounding)
            if crop_body_mask.shape != alpha.shape:
                crop_body_mask = cv2.resize(crop_body_mask, (alpha.shape[1], alpha.shape[0]))
            alpha = alpha * crop_body_mask
            
        alpha = alpha[:, :, np.newaxis]
        # Cast to float for math, then back to uint8
        blended = (alpha * img_overlay_crop.astype(float) + (1.0 - alpha) * img_crop.astype(float)).astype(np.uint8)
        img[y1:y2, x1:x2] = blended
    except Exception as e:
        print(f"Error in overlay_image_alpha: {e}")

def process_image_logic(img, cloth_id, size="M", category="upper"):
    """Core logic to detect pose/face and overlay clothing based on category."""
    h, w, _ = img.shape
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(img, cv2.COLOR_BGR2RGB))
    
    center_x, center_y, anchor_width = None, None, None
    body_mask = None
    
    # Size multiplier
    size_map = {"S": 0.85, "M": 1.0, "L": 1.15, "XL": 1.3, "XXL": 1.45}
    size_mult = size_map.get(size, 1.0)

    # 1. Try Pose Detection
    if pose_detector:
        pose_result = pose_detector.detect(mp_image)
        if pose_result.pose_landmarks:
            landmarks = pose_result.pose_landmarks[0]
            
            if category == "bottom":
                # Use Hips (23=Left hip, 24=Right hip)
                l_hip, r_hip = landmarks[23], landmarks[24]
                if l_hip.visibility > 0.15 and r_hip.visibility > 0.15:
                    lh_x, lh_y = int(l_hip.x * w), int(l_hip.y * h)
                    rh_x, rh_y = int(r_hip.x * w), int(r_hip.y * h)
                    center_x = (lh_x + rh_x) // 2
                    center_y = (lh_y + rh_y) // 2
                    anchor_width = abs(lh_x - rh_x)
            else:
                # Use Shoulders (11=Left, 12=Right)
                ls, rs = landmarks[11], landmarks[12]
                if ls.visibility > 0.15 and rs.visibility > 0.15:
                    ls_x, ls_y = int(ls.x * w), int(ls.y * h)
                    rs_x, rs_y = int(rs.x * w), int(rs.y * h)
                    center_x = (ls_x + rs_x) // 2
                    center_y = (ls_y + rs_y) // 2
                    anchor_width = abs(ls_x - rs_x)
                
            # Get body segmentation mask for realistic clipping
            if pose_result.segmentation_masks:
                mask_data = pose_result.segmentation_masks[0].numpy_view()
                # Dilate the mask slightly so clothes aren't "cut off" at the edges
                kernel = np.ones((15, 15), np.uint8)
                dilated_mask = cv2.dilate(mask_data, kernel, iterations=1)
                body_mask = cv2.resize(dilated_mask, (w, h))

    # 2. Fallback to Face Detection
    if center_x is None and face_detector:
        face_result = face_detector.detect(mp_image)
        if face_result.detections:
            bbox = face_result.detections[0].bounding_box
            face_center_x = bbox.origin_x + (bbox.width // 2)
            face_bottom_y = bbox.origin_y + bbox.height
            
            center_x = face_center_x
            if category == "bottom":
                # Estimate waist location far below face
                center_y = face_bottom_y + int(bbox.height * 2.8) 
                anchor_width = int(bbox.width * 3.2) # Wider estimated waist
            else:
                center_y = face_bottom_y + int(bbox.height * 0.15)
                anchor_width = int(bbox.width * 4.2)

    # 3. Perform Overlay
    if center_x is not None:
        cloth_img_path = cloth_id.replace('model/', 'images/').replace('.glb', '.png')
        print(f"Loading cloth image from: {cloth_img_path}")
        if os.path.exists(cloth_img_path):
            cloth_img = cv2.imread(cloth_img_path, cv2.IMREAD_UNCHANGED)
            if cloth_img is not None:
                if len(cloth_img.shape) == 3 or cloth_img.shape[2] == 3:
                    gray = cv2.cvtColor(cloth_img, cv2.COLOR_BGR2GRAY)
                    _, alpha = cv2.threshold(gray, 245, 255, cv2.THRESH_BINARY_INV)
                    cloth_img = cv2.cvtColor(cloth_img, cv2.COLOR_BGR2BGRA)
                    cloth_img[:, :, 3] = alpha

                # Tuning multipliers
                if category == "bottom":
                    base_scale = 4.8 # Increased from 3.8 for better coverage
                    y_offset_factor = 0.02 # Anchor even closer to waist top
                else:
                    base_scale = 3.3
                    y_offset_factor = 0.12 # Shirts anchor near neck
                
                scale_factor = (anchor_width * base_scale * size_mult) / cloth_img.shape[1]
                new_w = int(cloth_img.shape[1] * scale_factor)
                new_h = int(cloth_img.shape[0] * scale_factor)
                
                if new_w > 0 and new_h > 0:
                    cloth_res = cv2.resize(cloth_img, (new_w, new_h))
                    pos_x = center_x - (new_w // 2)
                    pos_y = center_y - int(new_h * y_offset_factor)
                    overlay_image_alpha(img, cloth_res[:,:,:3], pos_x, pos_y, cloth_res[:,:,3], body_mask)
    
    if center_x is not None:
        print(f"Detection Success: center=({center_x}, {center_y}), width={anchor_width}")
    else:
        print("Detection Failed: No pose or face landmarks found.")

    return img

@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({
        'status': 'ok',
        'pose_detector': pose_detector is not None,
        'face_detector': face_detector is not None
    })

@app.route('/process_tryon', methods=['POST'])
def process_tryon():
    try:
        data = request.json
        image_data = data.get('image')
        cloth_id = data.get('cloth')
        size = data.get('size', 'M')
        category = data.get('category', 'upper')
        if not image_data: return jsonify({'error': 'No image'}), 400
        
        header, encoded = image_data.split(",", 1)
        nparr = np.frombuffer(base64.b64decode(encoded), np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
        processed_img = process_image_logic(img, cloth_id, size, category)
        
        _, buffer = cv2.imencode('.jpg', processed_img)
        encoded_res = base64.b64encode(buffer).decode('utf-8')
        return jsonify({'result': f"data:image/jpeg;base64,{encoded_res}"})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@socketio.on('process_frame')
def handle_process_frame(data):
    try:
        image_data = data.get('image')
        cloth_id = data.get('cloth')
        size = data.get('size', 'M')
        category = data.get('category', 'upper')
        if not image_data: return

        header, encoded = image_data.split(",", 1)
        nparr = np.frombuffer(base64.b64decode(encoded), np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
        processed_img = process_image_logic(img, cloth_id, size, category)
        
        _, buffer = cv2.imencode('.jpg', processed_img)
        encoded_res = base64.b64encode(buffer).decode('utf-8')
        print(f"Frame processed and sent back for {cloth_id}")
        emit('frame_processed', {'result': f"data:image/jpeg;base64,{encoded_res}"})
    except Exception as e:
        print(f"SocketIO Error during processing: {e}")
        import traceback
        traceback.print_exc()

@socketio.on('connect')
def handle_connect():
    print(f"Client connected: {request.sid}")

@socketio.on('disconnect')
def handle_disconnect():
    print(f"Client disconnected: {request.sid}")

if __name__ == '__main__':
    print("Starting AI Try-On Backend on port 5050...")
    socketio.run(app, host='0.0.0.0', port=5050, debug=True)
