import * as tf from '../../node_modules/@tensorflow/tfjs/dist/tf.fesm.min.js';

const MODEL_PATH = `yolov5n_web_model/model.json`;
const LABELS_PATH = `yolov5n_web_model/labels.json`;

let model;
let labels;

async function carregarModelo() {
    labels = await fetch(LABELS_PATH).then(response => response.json());
    model = await tf.loadGraphModel(MODEL_PATH);
    self.postMessage({ type: 'ready' });
}

function preProcessar(imageData) {
    return tf.tidy(() => {
        return tf.browser.fromPixels(imageData)
            .div(255)
            .expandDims(0);
    });
}

async function detectar(imageData) {
    const entrada = preProcessar(imageData);

    // O modelo já embute NMS no grafo: Identity=boxes, Identity_1=scores,
    // Identity_2=classes, Identity_3=quantidade de detecções válidas.
    const [caixas, pontuacoes, classes, contagem] = await model.executeAsync(
        entrada, ['Identity', 'Identity_1', 'Identity_2', 'Identity_3']
    );

    const [arrayCaixas, arrayPontuacoes, arrayClasses, valorContagem] = await Promise.all([
        caixas.array(),
        pontuacoes.array(),
        classes.array(),
        contagem.data(),
    ]);

    const numDeteccoes = valorContagem[0];
    const predictions = [];
    for (let i = 0; i < numDeteccoes; i++) {
        const [y1, x1, y2, x2] = arrayCaixas[0][i];
        predictions.push({
            label: labels[arrayClasses[0][i]] ?? `class_${arrayClasses[0][i]}`,
            score: arrayPontuacoes[0][i],
            bbox: [x1, y1, x2 - x1, y2 - y1],
        });
    }

    tf.dispose([entrada, caixas, pontuacoes, classes, contagem]);
    return predictions;
}

const modeloCarregado = carregarModelo().catch(erro => {
    self.postMessage({ type: 'error', message: erro.message });
});

self.onmessage = async ({ data }) => {
    if (data.type !== 'frame') return;

    await modeloCarregado;
    if (!model) return;

    try {
        const predictions = await detectar(data.imageData);
        self.postMessage({ type: 'detections', predictions });
    } catch (erro) {
        self.postMessage({ type: 'error', message: erro.message });
    }
};
