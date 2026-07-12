import * as PIXI from 'pixi.js';

export function buildLayout(app) {
    const hudEl = document.createElement('div');
    hudEl.id = 'ml-hud';
    hudEl.style.position = 'fixed';
    hudEl.style.top = '16px';
    hudEl.style.right = '16px';
    hudEl.style.zIndex = '2000';
    hudEl.style.padding = '12px 14px';
    hudEl.style.borderRadius = '8px';
    hudEl.style.background = 'rgba(0, 0, 0, 0.82)';
    hudEl.style.color = '#ffffff';
    hudEl.style.fontFamily = 'monospace';
    hudEl.style.fontSize = '16px';
    hudEl.style.lineHeight = '1.35';
    hudEl.style.whiteSpace = 'pre-wrap';
    hudEl.style.pointerEvents = 'none';
    hudEl.style.maxWidth = '360px';
    document.body.appendChild(hudEl);

    // Container for HUD
    const hud = new PIXI.Container();
    hud.y = 16;
    hud.zIndex = 1000;
    hud.alpha = 1;

    // Score Text
    const scoreText = new PIXI.Text({
        text: 'Score: 0',
        style: {
            fontFamily: 'monospace',
            fontSize: 24,
            fill: 0xffffff,
            stroke: 0x000000,
        }
    });
    hud.addChild(scoreText);

    // Predictions Text
    const predictionsText = new PIXI.Text({
        text: 'Predictions:',
        style: {
            fontFamily: 'monospace',
            fontSize: 18,
            fill: 0xffffff,
            stroke: { color: 0x000000, width: 4 },
            wordWrap: true,
            wordWrapWidth: 420,
            align: 'left',
        }
    });
    predictionsText.y = 36;
    hud.addChild(predictionsText);

    // Add HUD to stage, ensure it's always on top
    app.stage.sortableChildren = true;
    app.stage.addChild(hud);

    // Function to reposition HUD at top-right
    function positionHUD() {
        // Margin from the right
        const margin = 16;
        // Find HUD width (in case text wraps/grows)
        const hudWidth = Math.max(scoreText.width, predictionsText.width);
        hud.x = app.renderer.width - hudWidth - margin;
    }

    // Formats a list of YOLO-style detections into a readable block
    function formatPredictions(predictions) {
        if (!predictions || predictions.length === 0) return 'Predictions: none';

        return 'Predictions:\n' + predictions
            .map((prediction) => {
                const label = prediction.label || 'unknown';
                const confidence = Math.round((prediction.score || 0) * 100);
                const [x, y] = Array.isArray(prediction.bbox)
                    ? prediction.bbox
                    : [prediction.x ?? 0, prediction.y ?? 0];
                return `${label} ${confidence}% (${Math.round(x)}, ${Math.round(y)})`;
            })
            .join('\n');
    }

    // Utility for updating HUD
    function updateHUD(data) {
        scoreText.text = `Score: ${data.score}`;
        predictionsText.text = formatPredictions(data.predictions);
        hudEl.textContent = `Score: ${data.score}\n${formatPredictions(data.predictions)}`;
        positionHUD();
    }

    // Position HUD initially and on every resize
    positionHUD();
    window.addEventListener('resize', () => {
        positionHUD();
    });

    return {
        updateHUD,
    };
}
