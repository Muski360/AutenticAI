
import { Img, staticFile } from "remotion";
import { Brand, Icon } from "./assets";
import { title, paragraphs } from "./document";
import { mix, progress, returnStart, settle, useSeconds } from "./timing";

function Article() {
  return (
    <article className="article">
      <h1>{title}</h1>
      {paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
    </article>
  );
}

export function Pointer({ x, y, press = 0, opacity = 1 }: { x: number; y: number; press?: number; opacity?: number }) {
  return (
    <svg aria-hidden="true" className="film-pointer" width="44" height="52" viewBox="0 0 33 39" style={{
      translate: x + "px " + y + "px", scale: 1 - 0.16 * press, opacity,
    }}>
      <path d="M3 2.5 29 24l-12.1 1.1-5.9 10.6z" fill="#102e44" stroke="#fffdf8" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

export function ChromePanel({ phase, spin = 0 }: { phase: "read" | "review" | "send"; spin?: number }) {
  return (
    <div className="extension" data-phase={phase}>
      <header className="extension-header"><Brand /><span>Sair</span></header>
      <div className="extension-intro">
        <h2>Nova <em>análise</em></h2>
        <p>Revise o texto da aba atual antes de enviar.</p>
        <div className="product-button read-button">Ler texto da aba <Icon name="right" /></div>
      </div>
      {phase === "review" && (
        <section className="extension-review">
          <h3>Revise o texto</h3>
          <p className="extension-excerpt">{paragraphs[0]}</p>
          <div className="extension-actions">
            <span className="muted-button">Cancelar</span>
            <span className="product-button confirm-button">Confirmar envio <Icon name="right" /></span>
          </div>
        </section>
      )}
      {phase === "send" && <p className="extension-progress"><span style={{ rotate: spin + "deg" }} /> Analisando texto…</p>}
      {phase === "read" && <div className="extension-history">Histórico <span className="muted-button">Abrir histórico</span></div>}
    </div>
  );
}

export function ChromeShot() {
  const frameTime = useSeconds();
  const returning = frameTime >= returnStart;
  const time = returning ? 0 : frameTime;
  const framing = progress(time, 0.36, 1.57);
  const targetIcon = progress(time, 0.3, 1.26);
  const open = progress(time, 1.34, 1.92, settle);
  const move = progress(time, 1.71, 2.74);
  const confirm = progress(time, 4.25, 5.3);
  const read = 2.82;
  const send = 5.44;
  const press = Math.max(
    progress(time, read - 0.08, read) * (1 - progress(time, read, read + 0.16)),
    progress(time, send - 0.09, send) * (1 - progress(time, send, send + 0.15)),
  );
  const phase = time >= send ? "send" : time >= read ? "review" : "read";
  return (
    <div className="scene chrome-shot" data-shot="chrome" style={{ visibility: frameTime < 8.15 || returning ? "visible" : "hidden" }}>
      <div className="chrome-canvas" style={{ scale: mix(1, 1.032, framing), translate: mix(0, -9, framing) + "px 0" }}>
        <div className="browser-frame">
          <div className="browser-tabs">
            <Img className="browser-app" src={staticFile("chrome.png")} alt="Google Chrome" />
            <div className="browser-tab"><Icon name="file" /><span>{title}</span><Icon name="cross" /></div>
            <Icon name="plus" />
            <div className="browser-window-actions"><Icon name="minimize" /><Icon name="restore" /><Icon name="cross" /></div>
          </div>
          <div className="browser-bar">
            <div className="browser-navigation"><i><Icon name="right" /></i><Icon name="right" /><Icon name="reload" /></div>
            <div className="browser-address"><Icon name="file" /><strong>Arquivo</strong><span>nota-webb.html</span></div>
            <div className="browser-extensions">
              <div className="browser-extension-trigger" style={{ backgroundColor: "rgb(45 187 239 / " + 0.25 * Math.max(open, targetIcon * 0.62) + ")" }}>
                <Img src={staticFile("icone.png")} alt="AutenticAI" />
              </div>
              <Icon name="puzzle" /><Icon name="more" />
            </div>
          </div>
          <div className="browser-surface"><Article /></div>
        </div>
        <div className="chrome-popup-motion" style={{
          opacity: open,
          scale: 0.94 + 0.06 * open,
          translate: "0 " + (-12 * (1 - open)) + "px",
        }}>
          <ChromePanel phase={phase} spin={360 * (time - send) / 0.82} />
        </div>
        <Pointer x={mix(1558, 1682, targetIcon) - 338 * move + 86 * confirm}
          y={mix(292, 182, targetIcon) + 285 * move + 296 * confirm}
          press={Math.max(press, progress(time, 1.24, 1.34) * (1 - progress(time, 1.34, 1.51)))}
          opacity={1 - progress(time, send + 0.04, send + 0.25)} />
      </div>
      <div className="platform-name chrome-name">Extensão Chrome</div>
    </div>
  );
}

const androidScreens = {
  article: { file: "android-article.png", label: "Botão flutuante do AutenticAI sobre a página" },
  consent: { file: "android-consent.png", label: "Autorização de captura de tela do Android" },
  review: { file: "android-review.png", label: "Prévia da captura no AutenticAI" },
};

export function Phone({ phase }: { phase: keyof typeof androidScreens }) {
  const screen = androidScreens[phase];
  return (
    <div className="phone">
      <Img className="phone-screen" src={staticFile("android/" + screen.file)} alt={screen.label} />
    </div>
  );
}

export function AndroidShot() {
  const time = useSeconds();
  const expand = progress(time, 0.05, 0.72);
  const approach = progress(time, 1.25, 2.86) * (1 - progress(time, 3.68, 4.55));
  const resize = progress(time, 6.85, 7.75, settle);
  const preview = progress(time, 8.45, 9.52);
  const phase = time >= 6.84 ? "review" : time >= 3.68 ? "consent" : "article";
  const target = progress(time, 1.65, 2.5) * (1 - progress(time, 3.65, 3.72));
  const tapOne = progress(time, 3.43, 3.66) * (1 - progress(time, 3.66, 3.73));
  const tapTwo = progress(time, 6.59, 6.82) * (1 - progress(time, 6.82, 6.88));
  return (
    <div className="scene android-shot" data-shot="android" style={{ clipPath: "inset(0 " + 100 * (1 - expand) + "% 0 0)" }}>
      <div className="android-caption">
        <div className="platform-name">Android</div>
        {phase === "article" && <h2>Toque no botão<br /><em>flutuante.</em></h2>}
        {phase === "consent" && <h2>Autorize<br />a captura.</h2>}
        {phase === "review" && <h2>Revise<br />o print.</h2>}
        <div className="android-rule" style={{ scale: progress(time, 0.41, 1.03) + " 1" }} />
      </div>
      <div className="android-phone-motion" style={{
        translate: mix(70, 0, expand) + 43 * approach - 68 * resize + 33 * preview + "px 0",
        scale: mix(0.94, 1, expand) + 0.52 * approach + 0.05 * resize + 0.2 * preview,
      }}>
        <Phone phase={phase} />
        <div className="android-preview-frame" style={{ opacity: 0.8 * preview }} />
        <div className="android-target" style={{ opacity: target, scale: 1.34 - 0.34 * target }} />
        <div className="touch-mark" style={{ left: 382, top: 450, opacity: tapOne, scale: 0.68 + 0.32 * tapOne }} />
        <div className="touch-mark" style={{ left: 322, top: 610, opacity: tapTwo, scale: 0.68 + 0.32 * tapTwo }} />
      </div>
    </div>
  );
}

