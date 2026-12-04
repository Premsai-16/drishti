# Drishti

Drishti is an audio-first camera workspace for reading print, recognizing Indian banknotes and locating common objects. Its primary camera tools run in the browser. The core experience uses bundled recognition assets and requires no API key.

![Drishti camera workspace with live obstacle tracking, text reading, banknote identification and scene description](docs/workspace.png)

## Try the submission

From the repository root, use Node.js 26 (verified with 26.5) and run:

```sh
npm ci
npm run build
npm start
```

Open **http://localhost:3000**. Click **Read text** and allow camera access, then hold up a printed page. Next choose **Live obstacle tracking** and point the camera at a stationary chair or a person who agrees to participate. Use **Stop tracking** to end alerts. These buttons work without microphone permission. For a single Indian banknote, choose **Identify note** and hold the whole note in view. Offline preparation is available under **Offline readiness**.

## Run

The `frontend/` workspace contains React, camera capture, OCR, tracking and PWA assets. The `backend/` workspace contains the Express API and provider integrations. From the repository root, use `npm install` and `npm run dev:both`, then open the printed localhost address. For a phone, serve the production build over HTTPS. Browsers require camera permission, and the voice-command button also requires microphone access and a supported speech recognition service. Spoken output uses the voices installed on the device. The language selector supports English, Hindi and Kannada.

## Hands-free demo

Activate **Start hands-free assistant** once and allow camera and microphone access. Say “identify note” for a single denomination, “start tracking” for live obstacle alerts, “stop tracking” to end tracking, or “read this” to hear print. “Stop talking” silences current speech. “What can I say?” reads command examples.

“Prepare offline” downloads the camera resources for the selected language. “Offline status” reads availability for note matching, object detection and OCR. Offline speech recognition depends on the browser and device.

## Camera demo

- Select **Describe scene** to hear recognized objects and their positions in the frame.
- Select **Read text** while holding a printed page steady. The reader uses the selected regional language alongside English.
- Select **Identify note** with the whole note in view. Visual matching checks banknote features against reference designs. If the match is ambiguous, OCR looks for a printed denomination and currency wording.
- Select **Live obstacle tracking** to monitor consecutive frames. A recognized object occupying a large part of the image can trigger a spoken warning. Apparent size is a proximity heuristic. The camera cannot measure clearance or identify every hazard.
- Select **Voice command** and say “describe scene,” “read text,” “identify note,” “obstacle alerts” or “stop.” The touch controls remain available across browsers.
- Use **Replay latest** to repeat a result. Stop the camera to release its tracks.

- Under **More tools and label readers**, choose a document, price tag, food label or medicine label to read its visible text. Enabling cloud descriptions also requests structured label details.
- Open **Saved contacts** to enroll one consenting person at a time. Recognition compares local face descriptors. Names and descriptors are stored on this browser until removed. Enrollment does not store the camera image.
- **Compact wearable layout** switches the workspace to a single column for small browser screens. Live tracking draws moving boxes and track IDs over the camera image.
- Under **Camera preferences**, enable cloud scene descriptions to send a frame to the backend on demand. Core camera modes run locally by default. The Vite server proxies `/api` to localhost port 3000. Set `DRISHTI_BACKEND_URL` to change the proxy target or `VITE_API_BASE_URL` when building for a separate API origin.

## Build

Run `npm run build` to generate the standalone web app in `dist`. The backend compiles into `backend/dist`. Use `npm start` and open `http://localhost:3000` for the compiled app, models and API together. The standalone frontend preview is also available with `npm run preview`. The separate Express service remains available through `npm run dev:server` for the project's Gemini API routes.

## Recognition resources

Object recognition uses TensorFlow.js COCO-SSD with the lite MobileNet v2 model. Tesseract.js uses the English, Hindi and Kannada models from the tessdata_best project. Currency matching uses jsfeat ORB feature descriptors derived from front and reverse reference photographs in the Wikimedia Commons Indian rupee banknote collection. The local reference set includes front and reverse designs for ₹1, ₹2, ₹5, ₹10, ₹20, ₹50, ₹100, ₹200, ₹500, ₹1,000 and ₹2,000. Coverage varies by issue and condition. This list includes historical notes. Recognition does not establish authenticity.

The banknote scanner checks the geometric distribution and layout of matching features. Ambiguous images can also be checked using the local YOLO and MobileNet ONNX models from [Indian Currency Detector](https://huggingface.co/Rathnavelu/indian-currency-cnn-yolo). Camera focus, cropping and note series affect recognition.

For an unclear banknote, enable an online second opinion under Vision tools or say “online notes on”. The local scorecard records result and speech-start timings for manual scans and lets you rate the results. Open **Offline readiness** to prepare local models and check availability.
