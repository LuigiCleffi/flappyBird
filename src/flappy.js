const POSICAO_X_PASSARO = 180

class Barreira {
    constructor(reversa = false) {
        this.container = new PIXI.Container()
        this.grafico = new PIXI.Graphics()
        this.container.addChild(this.grafico)
        this.reversa = reversa
        this.setAltura(150)
    }

    setAltura(altura) {
        this.grafico.clear()
        this.grafico.beginFill(0x639301)
        this.grafico.lineStyle(2, 0x000000, 1)
        this.grafico.drawRect(0, 0, 110, altura)
        this.grafico.endFill()

        this.grafico.beginFill(0xA5E82E)
        this.grafico.drawRect(0, altura, 110, 30)
        this.grafico.endFill()
    }
}

class ParDeBarreiras {
    constructor(altura, abertura, x) {
        this.container = new PIXI.Container()
        this.superior = new Barreira(true)
        this.inferior = new Barreira(false)

        this.container.addChild(this.superior.container)
        this.container.addChild(this.inferior.container)

        this.sortearAbertura = () => {
            const alturaSuperior = Math.random() * (altura - abertura)
            const alturaInferior = altura - abertura - alturaSuperior

            this.superior.setAltura(alturaSuperior)
            this.inferior.setAltura(alturaInferior)
            this.inferior.container.y = alturaSuperior + abertura
        }

        this.getX = () => this.container.x
        this.setX = valor => this.container.x = valor
        this.getLargura = () => 110

        this.sortearAbertura()
        this.setX(x)
    }
}

class Barreiras {
    constructor(altura, largura, abertura, espaco, notificarPonto) {
        this.pares = [
            new ParDeBarreiras(altura, abertura, largura),
            new ParDeBarreiras(altura, abertura, largura + espaco),
            new ParDeBarreiras(altura, abertura, largura + espaco * 2),
            new ParDeBarreiras(altura, abertura, largura + espaco * 3)
        ]

        const deslocamento = 2
        this.animar = () => {
            this.pares.forEach(par => {
                par.setX(par.getX() - deslocamento)

                if (par.getX() < -par.getLargura()) {
                    par.setX(par.getX() + espaco * this.pares.length)
                    par.sortearAbertura()
                }

                const cruzouOPassaro = par.getX() + deslocamento >= POSICAO_X_PASSARO && par.getX() < POSICAO_X_PASSARO
                if (cruzouOPassaro) notificarPonto()
            })
        }
    }
}

class Passaro {
    constructor(alturaJogo) {
        this.sprite = PIXI.Sprite.from('assets/imgs/passaro.png')
        this.sprite.anchor.set(0.5)
        this.sprite.width = 70
        this.sprite.height = 50
        this.sprite.x = POSICAO_X_PASSARO
        this.sprite.y = alturaJogo / 2

        this.alturaJogo = alturaJogo
        this.voando = false

        this.aoPressionar = () => this.voando = true
        this.aoSoltar = () => this.voando = false

        window.addEventListener('keydown', this.aoPressionar)
        window.addEventListener('keyup', this.aoSoltar)
    }

    destruir() {
        window.removeEventListener('keydown', this.aoPressionar)
        window.removeEventListener('keyup', this.aoSoltar)
    }

    getY = () => this.sprite.y
    setY = y => this.sprite.y = y

    animar() {
        const novoY = this.getY() + (this.voando ? -4 : 2)
        const alturaMaxima = this.alturaJogo - this.sprite.height / 2

        if (novoY <= this.sprite.height / 2) {
            this.setY(this.sprite.height / 2)
        } else if (novoY >= alturaMaxima) {
            this.setY(alturaMaxima)
        } else {
            this.setY(novoY)
        }
    }
}

class Progresso {
    constructor(stage) {
        this.texto = new PIXI.Text('0', {
            fontFamily: 'Pixel',
            fontSize: 70,
            fill: 0xffffff,
            fontWeight: 'bold'
        })
        this.texto.x = 24
        this.texto.y = 16
        stage.addChild(this.texto)
    }

    atualizarPontos(pontos) {
        this.texto.text = pontos
    }
}

class TelaGameOver {
    constructor(stage, largura, altura, reiniciar) {
        this.stage = stage
        this.container = new PIXI.Container()
        this.container.visible = false

        const centroX = largura / 2
        const centroY = altura / 2

        const fundo = new PIXI.Graphics()
        fundo.beginFill(0x000000, 0.5)
        fundo.drawRect(0, 0, largura, altura)
        fundo.endFill()
        this.container.addChild(fundo)

        const titulo = new PIXI.Text('GAME OVER', {
            fontFamily: 'Pixel',
            fontSize: 56,
            fill: 0xffa826,
            stroke: { color: 0x7a3b0e, width: 6, join: 'round' },
            fontWeight: 'bold'
        })
        titulo.anchor.set(0.5)
        titulo.x = centroX
        titulo.y = centroY - 160
        this.container.addChild(titulo)

        const painelLargura = 340
        const painelAltura = 180
        const painelTopo = centroY - painelAltura / 2

        const painel = new PIXI.Graphics()
        painel.beginFill(0xe8cf8a)
        painel.lineStyle(4, 0x6b4a1e, 1)
        painel.drawRoundedRect(centroX - painelLargura / 2, painelTopo, painelLargura, painelAltura, 16)
        painel.endFill()
        this.container.addChild(painel)

        const rotuloPontos = new PIXI.Text('PONTOS', {
            fontFamily: 'Pixel',
            fontSize: 18,
            fill: 0x6b4a1e,
            fontWeight: 'bold'
        })
        rotuloPontos.anchor.set(0.5)
        rotuloPontos.x = centroX
        rotuloPontos.y = painelTopo + 30
        this.container.addChild(rotuloPontos)

        this.textoPontos = new PIXI.Text('0', {
            fontFamily: 'Pixel',
            fontSize: 44,
            fill: 0x4a3210,
            fontWeight: 'bold'
        })
        this.textoPontos.anchor.set(0.5)
        this.textoPontos.x = centroX
        this.textoPontos.y = centroY - 5
        this.container.addChild(this.textoPontos)

        this.textoRecorde = new PIXI.Text('MELHOR: 0', {
            fontFamily: 'Pixel',
            fontSize: 18,
            fill: 0xd6432c,
            fontWeight: 'bold'
        })
        this.textoRecorde.anchor.set(0.5)
        this.textoRecorde.x = centroX
        this.textoRecorde.y = painelTopo + painelAltura - 24
        this.container.addChild(this.textoRecorde)

        const botaoLargura = 120
        const botaoAltura = 48
        const botaoTopo = painelTopo + painelAltura + 24

        const botao = new PIXI.Graphics()
        botao.beginFill(0xe25c3f)
        botao.lineStyle(4, 0x9c2f1c, 1)
        botao.drawRoundedRect(centroX - botaoLargura / 2, botaoTopo, botaoLargura, botaoAltura, 10)
        botao.endFill()
        botao.eventMode = 'static'
        botao.cursor = 'pointer'
        botao.on('pointerdown', reiniciar)
        this.container.addChild(botao)

        const textoBotao = new PIXI.Text('OK', {
            fontFamily: 'Pixel',
            fontSize: 28,
            fill: 0xffffff,
            fontWeight: 'bold'
        })
        textoBotao.anchor.set(0.5)
        textoBotao.x = centroX
        textoBotao.y = botaoTopo + botaoAltura / 2
        this.container.addChild(textoBotao)

        stage.addChild(this.container)
    }

    mostrar(pontos, recorde) {
        this.textoPontos.text = pontos
        this.textoRecorde.text = `MELHOR: ${recorde}`
        this.stage.addChild(this.container)
        this.container.visible = true
    }

    esconder() {
        this.container.visible = false
    }
}

function estaoSobrepostos(elementoA, elementoB) {
    const a = elementoA.getBounds()
    const b = elementoB.getBounds()

    const horizontal = a.left + a.width >= b.left && b.left + b.width >= a.left
    const vertical = a.top + a.height >= b.top && b.top + b.height >= a.top

    return horizontal && vertical
}

function colidiu(passaro, barreiras) {
    let colidiu = false

    barreiras.pares.forEach(parDeBarreiras => {
        if (!colidiu) {
            const superior = parDeBarreiras.superior.container
            const inferior = parDeBarreiras.inferior.container
            colidiu = estaoSobrepostos(passaro.sprite, superior) || estaoSobrepostos(passaro.sprite, inferior)
        }
    })

    return colidiu
}

async function iniciarJogo() {
    const areaDoJogo = document.querySelector('[wm-flappy]')
    const largura = areaDoJogo.clientWidth || 1200
    const altura = areaDoJogo.clientHeight || 700

    await PIXI.Assets.load('assets/imgs/passaro.png')

    const app = new PIXI.Application()
    await app.init({
        width: largura,
        height: altura,
        backgroundColor: 0x00bfff,
        antialias: true,
        resolution: window.devicePixelRatio || 1,
        autoDensity: true
    })

    areaDoJogo.innerHTML = ''
    areaDoJogo.appendChild(app.canvas)
    window.__flappyApp = app

    const fundo = new PIXI.Graphics()
    fundo.beginFill(0x00bfff)
    fundo.drawRect(0, 0, largura, altura)
    fundo.endFill()
    app.stage.addChild(fundo)

    const chao = new PIXI.Graphics()
    chao.beginFill(0x6cbf00)
    chao.drawRect(0, altura - 40, largura, 40)
    chao.endFill()
    app.stage.addChild(chao)

    const progresso = new Progresso(app.stage)

    let barreiras, passaro, pontos
    let recorde = Number(localStorage.getItem('flappyMelhorPontuacao')) || 0

    const loop = () => {
        barreiras.animar()
        passaro.animar()

        if (colidiu(passaro, barreiras)) {
            app.ticker.remove(loop)

            if (pontos > recorde) {
                recorde = pontos
                localStorage.setItem('flappyMelhorPontuacao', recorde)
            }

            telaGameOver.mostrar(pontos, recorde)
        }
    }

    function novaPartida() {
        if (passaro) passaro.destruir()
        if (passaro) app.stage.removeChild(passaro.sprite)
        if (barreiras) barreiras.pares.forEach(par => app.stage.removeChild(par.container))

        pontos = 0
        progresso.atualizarPontos(pontos)

        barreiras = new Barreiras(altura, largura, 200, 400, () => progresso.atualizarPontos(++pontos))
        passaro = new Passaro(altura)

        app.stage.addChild(passaro.sprite)
        barreiras.pares.forEach(par => app.stage.addChild(par.container))
        app.stage.addChild(progresso.texto)

        app.ticker.add(loop)
    }

    const telaGameOver = new TelaGameOver(app.stage, largura, altura, () => {
        telaGameOver.esconder()
        novaPartida()
    })

    novaPartida()
}

iniciarJogo()