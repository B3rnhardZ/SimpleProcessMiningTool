import { SOURCE_CODE_URL } from "../config";
import { texts } from "../texts/de";
import "./AppHeader.css";

export function AppHeader() {
  return (
    <header className="app-header">
      <span className="app-header__title">{texts.app.title}</span>
      <a className="app-header__link" href={SOURCE_CODE_URL} target="_blank" rel="noreferrer">
        {texts.app.sourceCode}
      </a>
    </header>
  );
}
