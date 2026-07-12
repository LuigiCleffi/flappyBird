import * as PIXI from 'pixi.js';

export function buildLayout(app) {
    // Container for HUD
    const hud = new PIXI.Container();
    hud.y = 16;
    hud.zIndex = 1000;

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
            fontSize: 16,
            fill: 0xfff666,
            stroke: 0x333300,
            wordWrap: true,
            wordWrapWidth: 420,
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
            .map(({ label, score, bbox }) => {
                const confidence = Math.round(score * 100);
                const [x, y] = bbox || [0, 0];
                return `${label} ${confidence}% (${Math.round(x)}, ${Math.round(y)})`;
            })
            .join('\n');
    }

    // Utility for updating HUD
    function updateHUD(data) {
        scoreText.text = `Score: ${data.score}`;
        predictionsText.text = formatPredictions(data.predictions);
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
