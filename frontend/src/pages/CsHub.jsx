import ExamSetup, { ExamHistory } from '../components/ExamSetup.jsx';
import { PageHead } from '../components/ui.jsx';

export default function CsHub() {
  return (
    <>
      <PageHead title="CS fundamentals">Test yourself on DSA, OOP, DBMS, OS, CN, React and JavaScript.</PageHead>
      <ExamSetup kind="cs" />
      <ExamHistory kind="cs" />
    </>
  );
}
