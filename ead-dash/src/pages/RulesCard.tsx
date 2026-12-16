import { FiInfo } from "react-icons/fi";
import { ruleList, type Report } from "./grades";

export function RulesCard({ report }: { report: Report }) {
  return (
    <aside className="rules-card" aria-label="Como as notas são calculadas">
      <span className="rules-icon" aria-hidden="true"><FiInfo size={20} /></span>
      <div>
        <h2>Como as notas são calculadas</h2>
        <ul>{ruleList(report).map((text) => <li key={text}>{text}</li>)}</ul>
      </div>
    </aside>
  );
}
