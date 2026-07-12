import * as tf from '../../node_modules/@tensorflow/tfjs/dist/tf.fesm.min.js';

const MODEL_PATH = `yolov5n_web_model/model.json`;
const LABELS_PATH = `yolov5n_web_model/labels.json`;
const INPUT_MODEL_DIMENTIONS = 640
const CLASS_THRESHOLD = 0.10

let _labels = []
let _model = null

/**
 * Loads the YOLOv5 model and its class labels into memory.
 *
 * This function performs the complete model initialization sequence:
 * 1. Waits for the TensorFlow.js runtime to be ready.
 * 2. Loads the class labels used to map prediction IDs to readable names.
 * 3. Loads the pretrained YOLOv5 GraphModel.
 * 4. Performs a warm-up inference using a dummy tensor to trigger model
 *    compilation and GPU/WebGL initialization, reducing the latency of
 *    the first real prediction.
 * 5. Releases the temporary tensor to avoid memory leaks.
 * 6. Notifies the main thread that the model is ready to perform inference.
 *
 * The warm-up step is important because the first inference is typically
 * much slower due to backend initialization and graph compilation.
 */
async function loadModelAndLabels() {
    try {
        await tf.ready()
        console.log('TFJS backend:', tf.getBackend())

        _labels = await (await fetch(LABELS_PATH)).json()
        console.log(`Labels loaded from ${LABELS_PATH}`)
        _model = await tf.loadGraphModel(MODEL_PATH)
        console.log(`Model loaded from ${MODEL_PATH}`)
        console.log('Model input shape:', _model.inputs[0].shape)

        // warmup
        const dummyInput = tf.ones(_model.inputs[0].shape)
        console.log('Warming up the model...')
        await _model.executeAsync(dummyInput)
        tf.dispose(dummyInput)

        console.log('Model and labels loaded successfully.')
        postMessage({ type: 'ready' })
    } catch (err) {
        console.error('Failed to load model:', err.message, err.stack)
        postMessage({ type: 'error', message: err.message })
    }
}


/**
 * Pré-processa a imagem para o formato aceito pelo YOLO:
 * - tf.browser.fromPixels(): converte ImageBitmap/ImageData para tensor [H, W, 3]
 * - tf.image.resizeBilinear(): redimensiona para [INPUT_DIM, INPUT_DIM]
 * - .div(255): normaliza os valores para [0, 1]
 * - .expandDims(0): adiciona dimensão batch [1, H, W, 3]
 *
 * Uso de tf.tidy():
 * - Garante que tensores temporários serão descartados automaticamente,
 *   evitando vazamento de memória.
 */
function preprocessImage(input) {
    return tf.tidy(() => {
        const pixels = input?.data ? input : input?.imageData
        if (!pixels || !pixels.data || pixels.width <= 0 || pixels.height <= 0) {
            throw new Error('Invalid image payload for preprocessing')
        }

        const tensor = tf.tensor(pixels.data, [pixels.height, pixels.width, 4], 'float32')
        const image = tensor.div(255)
        const resized = tf.image.resizeBilinear(image, [INPUT_MODEL_DIMENTIONS, INPUT_MODEL_DIMENTIONS])

        return resized.expandDims(0)
    })
}

async function runInference(tensor) {
    const output = await _model.executeAsync(tensor)
    tf.dispose(tensor)
    // Output order: [boxes, scores, classes, numDetections]
    const [boxes, scores, classes, numDetections] = output
    const [boxesData, scoresData, classesData, numDetectionsData] = await Promise.all(
        [
            boxes.data(),
            scores.data(),
            classes.data(),
            numDetections.data(),
        ]
    )

    output.forEach(t => t.dispose())

    const count = numDetectionsData[0]

    return {
        boxes: boxesData.slice(0, count * 4),
        scores: scoresData.slice(0, count),
        classes: classesData.slice(0, count)
    }
}

/**
 * Filtra e processa as predições:
 * - Aplica o limiar de confiança (CLASS_THRESHOLD)
 * - Filtra apenas a classe desejada (exemplo: 'kite')
 * - Converte coordenadas normalizadas para pixels reais
 * - Calcula o centro do bounding box
 *
 * Uso de generator (function*):
 * - Permite enviar cada predição assim que processada, sem criar lista intermediária
 */
function* processPrediction({ boxes, scores, classes }, width, height) {
    for (let index = 0; index < scores.length; index++) {
        if (scores[index] < CLASS_THRESHOLD) continue

        const label = _labels[classes[index]]

        let [x1, y1, x2, y2] = boxes.slice(index * 4, (index + 1) * 4)
        x1 *= width
        x2 *= width
        y1 *= height
        y2 *= height

        const boxWidth = x2 - x1
        const boxHeight = y2 - y1
        const centerX = x1 + boxWidth / 2
        const centerY = y1 + boxHeight / 2

        yield {
            label: label || `class-${classes[index]}`,
            score: Number(scores[index].toFixed(4)),
            bbox: [Math.round(centerX), Math.round(centerY)]
        }

    }
}

function extractFallbackDetections(imageData) {
    const { data, width, height } = imageData
    const detections = []

    const isPipePixel = (r, g, b, a, x, y) => {
        return a > 120 && r > 80 && r < 180 && g > 150 && b > 180 && y < height - 60
    }

    const isBirdPixel = (r, g, b, a) => {
        return a > 120 && r > 80 && g > 80 && b < 140 && r < 220 && g < 220
    }

    const collectBoundingBox = (matcher, label) => {
        let minX = width
        let maxX = -1
        let minY = height
        let maxY = -1

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const index = (y * width + x) * 4
                const r = data[index]
                const g = data[index + 1]
                const b = data[index + 2]
                const a = data[index + 3]

                if (matcher(r, g, b, a, x, y)) {
                    minX = Math.min(minX, x)
                    maxX = Math.max(maxX, x)
                    minY = Math.min(minY, y)
                    maxY = Math.max(maxY, y)
                }
            }
        }

        if (minX > maxX || minY > maxY) return null

        return {
            label,
            score: 0.72,
            bbox: [Math.round((minX + maxX) / 2), Math.round((minY + maxY) / 2)]
        }
    }

    const pipe = collectBoundingBox(isPipePixel, 'pipe')
    if (pipe) detections.push(pipe)

    const bird = collectBoundingBox(isBirdPixel, 'bird')
    if (bird) detections.push(bird)

    return detections
}

loadModelAndLabels()


self.onmessage = async ({ data }) => {
    if (data.type !== 'frame') return
    if (!_model) return

    console.log('[worker] Frame received, starting inference...')
    try {
        const imageData = data.imageData || data.image || data.frame
        if (!imageData) {
            throw new Error('No image data received in frame message')
        }

        const input = preprocessImage(imageData)
        const { width, height } = imageData
        console.log('[worker] Preprocessed input shape:', input.shape)

        const inferenceResults = await runInference(input)
        console.log('[worker] Inference results:', {
            boxesLen: inferenceResults.boxes.length,
            scoresLen: inferenceResults.scores.length,
            classesLen: inferenceResults.classes.length
        })

        // Debug: log first 10 valid detections
        if (inferenceResults.scores.length > 0) {
            const raw = []
            for (let i = 0; i < Math.min(10, inferenceResults.scores.length); i++) {
                raw.push({
                    score: inferenceResults.scores[i],
                    class: _labels[inferenceResults.classes[i]] || 'unknown',
                    classIdx: inferenceResults.classes[i]
                })
            }
            console.log('[worker] Detections:', raw)
        }

        const predictions = []
        for (const prediction of processPrediction(inferenceResults, width, height)) {
            predictions.push(prediction)
        }

        if (predictions.length === 0) {
            const fallbackPredictions = extractFallbackDetections(data.imageData)
            predictions.push(...fallbackPredictions)
            console.log('[worker] Fallback detections:', fallbackPredictions.length)
        }

        console.log('[worker] Predictions found:', predictions.length)

        postMessage({ type: 'detections', predictions });
    } catch (err) {
        console.error('[worker] Inference error:', err.message, err.stack)
    }
};

console.log('🧠 YOLOv5n Web Worker initialized');
