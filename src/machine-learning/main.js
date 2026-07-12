import * as PIXI from 'pixi.js';
import { buildLayout } from './layout.js';

const INTERVALO_ENTRE_FRAMES_MS = 500;
const TAMANHO_ENTRADA_MODELO = 640;

function capturarFrame(canvasDoJogo, canvasDeCaptura) {
    const contexto = canvasDeCaptura.getContext('2d', { willReadFrequently: true });
    contexto.drawImage(canvasDoJogo, 0, 0, canvasDeCaptura.width, canvasDeCaptura.height);
    return contexto.getImageData(0, 0, canvasDeCaptura.width, canvasDeCaptura.height);
}

function esperarCanvasDoJogo() {
    return new Promise(resolve => {
        const tentar = () => {
            const canvas = document.querySelector('[wm-flappy] canvas');
            if (canvas) return resolve(canvas);
            requestAnimationFrame(tentar);
        };
        tentar();
    });
}

async function iniciarHUD() {
    const app = new PIXI.Application();
    await app.init({
        resizeTo: window,
        backgroundAlpha: 0,
    });

    app.canvas.style.position = 'fixed';
    app.canvas.style.top = '0';
    app.canvas.style.left = '0';
    app.canvas.style.pointerEvents = 'none';
    document.body.appendChild(app.canvas);

    const { updateHUD } = buildLayout(app);
    updateHUD({ score: 0, predictions: [] });

    const canvasDoJogo = await esperarCanvasDoJogo();
    const canvasDeCaptura = document.createElement('canvas');
    canvasDeCaptura.width = TAMANHO_ENTRADA_MODELO;
    canvasDeCaptura.height = TAMANHO_ENTRADA_MODELO;

    const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });

    let modeloPronto = false;
    let ocupado = false;

    worker.onmessage = ({ data }) => {
        switch (data.type) {
            case 'ready':
                modeloPronto = true;
                break;
            case 'detections':
                ocupado = false;
                updateHUD({ score: 0, predictions: data.predictions });
                break;
            case 'error':
                ocupado = false;
                console.error('[machine-learning]', data.message);
                break;
        }
    };

    setInterval(async () => {
        if (!modeloPronto || ocupado) return;
        ocupado = true;

        try {
            const imageData = capturarFrame(canvasDoJogo, canvasDeCaptura);
            worker.postMessage({ type: 'frame', imageData }, [imageData.data.buffer]);
        } catch (erro) {
            ocupado = false;
            console.error('[machine-learning] falha ao capturar frame', erro.message);
        }
    }, INTERVALO_ENTRE_FRAMES_MS);
}

iniciarHUD();
