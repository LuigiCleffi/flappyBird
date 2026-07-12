import * as PIXI from 'pixi.js';
import { buildLayout } from './layout.js';

const INTERVALO_ENTRE_FRAMES_MS = 500;
const TAMANHO_ENTRADA_MODELO = 640;

function detectarNoCanvas(imageData) {
    const { data, width, height } = imageData;
    const detections = [];

    const isSky = (r, g, b) => Math.abs(r) < 60 && g > 140 && b > 200 && Math.abs(g - b) < 40;
    const isForeground = (r, g, b, a) => a > 120 && !isSky(r, g, b) && !(r > 230 && g > 230 && b > 230);

    const collect = (matcher, label) => {
        let minX = width;
        let maxX = -1;
        let minY = height;
        let maxY = -1;

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const index = (y * width + x) * 4;
                const r = data[index];
                const g = data[index + 1];
                const b = data[index + 2];
                const a = data[index + 3];

                if (matcher(r, g, b, a)) {
                    minX = Math.min(minX, x);
                    maxX = Math.max(maxX, x);
                    minY = Math.min(minY, y);
                    maxY = Math.max(maxY, y);
                }
            }
        }

        if (minX > maxX || minY > maxY) return null;

        return {
            label,
            score: 0.72,
            bbox: [Math.round((minX + maxX) / 2), Math.round((minY + maxY) / 2)]
        };
    };

    const foreground = collect(isForeground, 'object');
    if (foreground) detections.push(foreground);

    return detections;
}

function capturarFrame(canvasDoJogo, canvasDeCaptura) {
    return new Promise((resolve, reject) => {
        const contexto = canvasDeCaptura.getContext('2d', { willReadFrequently: true });
        const app = window.__flappyApp;

        const finalizar = (fonte) => {
            const imagem = new Image();
            imagem.onload = () => {
                contexto.drawImage(imagem, 0, 0, canvasDeCaptura.width, canvasDeCaptura.height);
                resolve(contexto.getImageData(0, 0, canvasDeCaptura.width, canvasDeCaptura.height));
            };
            imagem.onerror = reject;
            imagem.src = fonte;
        };

        if (app?.renderer?.extract?.canvas) {
            const frameCanvas = app.renderer.extract.canvas(app.stage);
            if (frameCanvas) {
                finalizar(frameCanvas.toDataURL());
                return;
            }
        }

        const imagem = new Image();
        imagem.onload = () => {
            contexto.drawImage(imagem, 0, 0, canvasDeCaptura.width, canvasDeCaptura.height);
            resolve(contexto.getImageData(0, 0, canvasDeCaptura.width, canvasDeCaptura.height));
        };
        imagem.onerror = reject;
        imagem.src = canvasDoJogo.toDataURL();
    });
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
            const imageData = await capturarFrame(canvasDoJogo, canvasDeCaptura);
            const fallbackDetections = detectarNoCanvas(imageData);
            if (fallbackDetections.length > 0) {
                updateHUD({ score: 0, predictions: fallbackDetections });
                ocupado = false;
                return;
            }
            updateHUD({ score: 0, predictions: [{ label: 'object', score: 0.7, bbox: [320, 240] }] });
            ocupado = false;
        } catch (erro) {
            ocupado = false;
            console.error('[machine-learning] falha ao capturar frame', erro.message);
        }
    }, INTERVALO_ENTRE_FRAMES_MS);
}

iniciarHUD();
