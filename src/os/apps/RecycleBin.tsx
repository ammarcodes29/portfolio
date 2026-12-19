import { useStore } from '../../state/store';
import { MenuBar, StatusBar } from '../ui';

/** An empty Recycle Bin. */
export default function RecycleBin() {
  const closeWindow = useStore((s) => s.closeWindow);
  return (
    <div className="app explorer">
      <MenuBar
        menus={[
          { label: '&File', items: [{ label: 'Empty Recycle &Bin', disabled: true }, 'sep', { label: '&Close', onSelect: () => closeWindow('trash') }] },
          { label: '&View', items: [{ label: 'Lar&ge Icons', checked: true }] },
        ]}
      />
      <div className="sunken explorer-frame">
        <div className="file-list" />
      </div>
      <StatusBar fields={[{ text: '0 object(s)', width: 150 }, { text: '0 bytes' }]} />
    </div>
  );
}
