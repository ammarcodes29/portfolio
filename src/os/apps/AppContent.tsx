import type { AppId } from '../../state/store';
import Notepad from './Notepad';
import Projects from './Projects';
import WordPad from './WordPad';
import Terminal from './Terminal';
import Resume from './Resume';
import Mail from './Mail';
import Browser from './Browser';
import VoidRunner from './VoidRunner';
import RecycleBin from './RecycleBin';

export default function AppContent({ id, arg }: { id: AppId; arg?: string }) {
  switch (id) {
    case 'about': return <Notepad />;
    case 'projects': return <Projects initial={arg} />;
    case 'experience': return <WordPad />;
    case 'terminal': return <Terminal />;
    case 'resume': return <Resume />;
    case 'contact': return <Mail />;
    case 'internet': return <Browser />;
    case 'voidrunner': return <VoidRunner />;
    case 'trash': return <RecycleBin />;
  }
}
