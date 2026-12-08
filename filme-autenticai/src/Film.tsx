
import { useEffect } from "react";
import { Audio } from "@remotion/media";
import { Interactive, Sequence, staticFile, useDelayRender, useVideoConfig } from "remotion";
import { Brand } from "./assets";
import { AndroidShot, ChromePanel, ChromeShot, Phone } from "./Platforms";
import { WebFrame, Workspace } from "./Workspace";
import { androidStart, platformsStart, progress, settle, signatureStart, useSeconds, workspaceStart } from "./timing";
import "./film.css";

const fontUrl = staticFile("Inter.woff2");

function useBrandFont() {
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  useEffect(() => {
    const handle = delayRender("Carregando a fonte original do AutenticAI");
    const font = new FontFace("Inter Filme", "url(" + fontUrl + ")", { weight: "400 900" });
    font.load().then((loadedFont) => {
      document.fonts.add(loadedFont);
      continueRender(handle);
    }).catch(cancelRender);
    return () => { document.fonts.delete(font); };
  }, [cancelRender, continueRender, delayRender]);
}

function Platforms() {
  const time = useSeconds();
  const lift = progress(time, 0, 0.59, settle);
  return (
    <div className="scene platform-shot" data-shot="plataformas" style={{ clipPath: "inset(" + 100 * (1 - lift) + "% 0 0)" }}>
      <div className="platform-shelf" style={{ translate: "0 " + (-36 * (1 - lift)) + "px" }}>
        <div className="mini mini-extension"><ChromePanel phase="review" /></div>
        <div className="mini mini-web"><WebFrame time={4.05} /></div>
        <div className="mini mini-phone"><Phone phase="review" /></div>
      </div>
      <div className="platform-list"><span>Extensão Chrome</span><span>Web</span><span>Android</span></div>
    </div>
  );
}

function Signature() {
  // Mesmos movimentos e enquadramento da assinatura original.
  const time = useSeconds(21.95);
  const cover = progress(time, 21.95, 22.85);
  const uncover = progress(time, 26.56, 27.62);
  const logo = progress(time, 22.53, 23.55, settle);
  const type = progress(time, 23.11, 23.93, settle);
  const logoExit = progress(time, 26.14, 26.66);
  const typeExit = progress(time, 26.25, 26.75);
  const top = 59.7 * uncover;
  const left = 18.3 * (1 - cover);
  const right = 81.7 * (1 - cover);
  const bottom = 36.8 * uncover;
  return (
    <div className="scene signature" data-shot="assinatura" style={{
      clipPath: "inset(" + top + "% " + right + "% " + bottom + "% " + left + "%)",
      opacity: 1 - progress(time, 27.3, 27.73),
    }}>
      <div className="signature-halo" />
      <div className="signature-lockup" style={{
        clipPath: "inset(-8% " + 100 * (1 - logo) + "% -8% -2%)",
        translate: "0 " + 29 * logoExit + "px",
        opacity: 1 - logoExit,
      }}>
        <Brand />
      </div>
      <div className="signature-line" style={{
        scale: logo * (1 - 0.7 * uncover) + " 1",
        translate: "0 " + 113 * uncover + "px",
        opacity: logo * (1 - uncover),
      }} />
      <div className="signature-title" style={{
        translate: "0 " + (23 * (1 - type) - 25 * typeExit) + "px",
        opacity: type * (1 - typeExit),
      }}>
        <Interactive.Div name="Slogan">Leia <em>além</em> da frase.</Interactive.Div>
      </div>
    </div>
  );
}

export function Film() {
  useBrandFont();
  const { fps } = useVideoConfig();
  return (
    <div className="film" lang="pt-BR">
      <Sequence name="Extensão Chrome · abertura e retorno">
        <ChromeShot />
      </Sequence>
      <Sequence name="Android · captura e prévia" from={Math.round(androidStart * fps)} durationInFrames={Math.round(13 * fps)}>
        <AndroidShot />
      </Sequence>
      <Sequence name="Web · fontes e indícios de IA" from={Math.round(workspaceStart * fps)} durationInFrames={Math.round(16.02 * fps)}>
        <Workspace />
      </Sequence>
      <Sequence name="Chrome, Web e Android" from={Math.round(platformsStart * fps)} durationInFrames={Math.round(1.93 * fps)}>
        <Platforms />
      </Sequence>
      <Sequence name="Leia além da frase" from={Math.round(signatureStart * fps)}>
        <Signature />
      </Sequence>
      <Audio name="Trilha original · 120 BPM" src={staticFile("trilha.wav")} />
    </div>
  );
}

