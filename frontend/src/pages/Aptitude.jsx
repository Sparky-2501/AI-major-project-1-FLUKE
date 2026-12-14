import ExamSetup, { ExamHistory } from '../components/ExamSetup.jsx';
import { PageHead } from '../components/ui.jsx';

export default function Aptitude() {
  return (
    <>
      <PageHead title="Aptitude">Choose what to practise and how long you have.</PageHead>
      <ExamSetup kind="aptitude" />
      <ExamHistory kind="aptitude" />
    </>
  );
}
