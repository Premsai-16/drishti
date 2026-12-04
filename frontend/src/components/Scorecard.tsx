import { useState } from "react";
import { phrase, type Lang } from "../vision";

export interface Trial {
  id: number;
  tool: string;
  language: Lang;
  first: boolean;
  elapsed: number;
  spoken?: number;
  text: string;
}

export function Scorecard({ trials, lang }: { trials: Trial[]; lang: Lang }) {
  const t = (en: string, hi: string, kn: string) => phrase(lang, en, hi, kn);
  const outcomes = [t("Correct", "सही", "ಸರಿ"), t("Wrong", "गलत", "ತಪ್ಪು"), t("Uncertain / retry", "अनिश्चित / फिर प्रयास", "ಅನಿಶ್ಚಿತ / ಮರುಪ್ರಯತ್ನ")];
  const [ratings, setRatings] = useState<Record<number, string>>({});
  const [lighting, setLighting] = useState<Record<number, string>>({});
  const counts = outcomes.map((_, i) => trials.filter(trial => ratings[trial.id] === String(i)).length);
  return <details className="panel extra">
    <summary>{t("Accuracy and speed scorecard", "सटीकता और गति", "ನಿಖರತೆ ಮತ್ತು ವೇಗ")}</summary>
    <p>{t("Compare each result with the actual page, object or note. Try daylight and low light. This session keeps the latest 30 manual scans.", "हर परिणाम की असली वस्तु से तुलना करें। उजाले और कम रोशनी में जाँचें। इस सत्र के अंतिम 30 स्कैन यहाँ हैं।", "ಪ್ರತಿ ಫಲಿತಾಂಶವನ್ನು ನಿಜವಾದ ವಸ್ತುವಿನೊಂದಿಗೆ ಹೋಲಿಸಿ. ಬೆಳಕು ಮತ್ತು ಮಂದ ಬೆಳಕಿನಲ್ಲಿ ಪರೀಕ್ಷಿಸಿ. ಈ ಅವಧಿಯ ಕೊನೆಯ 30 ಸ್ಕ್ಯಾನ್‌ಗಳು ಇಲ್ಲಿವೆ.")}</p>
    <p>{outcomes.map((name, i) => name + " · " + counts[i]).join("　")}</p>
    {trials.map(trial => <article key={trial.id} className="trial">
      <strong>{trial.tool} · {trial.language.toUpperCase()}</strong>
      <p>{trial.text}</p>
      <small>{trial.first ? t("First scan", "पहला स्कैन", "ಮೊದಲ ಸ್ಕ್ಯಾನ್") : t("Repeat scan", "दोबारा स्कैन", "ಮರು ಸ್ಕ್ಯಾನ್")} · {t("Result", "परिणाम", "ಫಲಿತಾಂಶ")} {(trial.elapsed / 1000).toFixed(1)} s · {t("Speech start", "आवाज़ शुरू", "ಮಾತು ಆರಂಭ")} {trial.spoken === undefined ? "—" : (trial.spoken / 1000).toFixed(1) + " s"}</small>
      <label>{t("Lighting", "रोशनी", "ಬೆಳಕು")} <select value={lighting[trial.id] ?? ""} onChange={e => setLighting({ ...lighting, [trial.id]: e.target.value })}>
        <option value="">{t("Unspecified", "दर्ज नहीं", "ದಾಖಲಾಗಿಲ್ಲ")}</option>
        {[t("Daylight", "दिन का उजाला", "ಹಗಲು ಬೆಳಕು"), t("Indoor", "कमरे की रोशनी", "ಒಳಾಂಗಣ"), t("Low light", "कम रोशनी", "ಮಂದ ಬೆಳಕು")].map((light,i) => <option key={i} value={i}>{light}</option>)}
      </select></label>
      <label>{t("Your assessment", "आपका आकलन", "ನಿಮ್ಮ ಮೌಲ್ಯಮಾಪನ")} <select value={ratings[trial.id] ?? ""} onChange={e => setRatings({ ...ratings, [trial.id]: e.target.value })}>
        <option value="">{t("Unrated", "जाँच बाकी", "ಪರಿಶೀಲಿಸಿಲ್ಲ")}</option>
        {outcomes.map((name,i) => <option key={i} value={i}>{name}</option>)}
      </select></label>
    </article>)}
  </details>;
}
