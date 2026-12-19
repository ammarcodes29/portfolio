import { useEffect, useState, type ReactNode } from 'react';
import { useStore } from '../state/store';
import { sfx } from '../audio/sfx';
import { MACHINE } from '../data/portfolio';
import { prefersReducedMotion } from '../hooks/useViewport';

/**
 * Power-on self test, in 80×25 text mode, paced like a real late-90s board:
 * the video BIOS banner, the memory count, the floppy seek, IDE detection
 * (slow for the hard disk, quick for empty channels), the configuration
 * table, DMI, then the monitor clicks over into graphics mode.
 * Any key or click skips straight to the desktop.
 */

const MEM_K = 131072;

/** ms after the boot starts */
const T = {
  bios: 560,
  beep: 640,
  memStart: 760,
  memEnd: 1620,
  floppy: 1700,
  pnp: 1760,
  ide: [1900, 2560, 2760, 3000] as const,
  ideResult: [2380, 2660, 2900, 3080] as const,
  config: 3380,
  pci: 3620,
  dmi: 3820,
  dmiDots: 8,
  dmiStep: 60,
  blank: 4400,
  graphics: 4720,
  done: 5080,
};

const IDE = [
  ['Primary Master  ', 'AE8400AT'],
  ['Primary Slave   ', 'None'],
  ['Secondary Master', 'AE-CD52X ATAPI CDROM'],
  ['Secondary Slave ', 'None'],
] as const;

type Screen = 'vga' | 'bios' | 'config' | 'blank' | 'black';

export default function Boot() {
  const bootDone = useStore((s) => s.bootDone);
  const [screen, setScreen] = useState<Screen>('vga');
  const [mem, setMem] = useState(0);
  const [memDone, setMemDone] = useState(false);
  const [pnp, setPnp] = useState(false);
  const [ide, setIde] = useState(0);
  const [ideDone, setIdeDone] = useState(0);
  const [pci, setPci] = useState(false);
  const [dmi, setDmi] = useState(-1);

  useEffect(() => {
    const speed = prefersReducedMotion() ? 0.5 : 1;
    const timers: number[] = [];
    const at = (t: number, fn: () => void) => timers.push(window.setTimeout(fn, t * speed));

    at(T.bios, () => setScreen('bios'));
    at(T.beep, () => sfx.play('beep', { volume: 0.28 }));

    // memory count: the BIOS tests in 1 MB steps, quickly
    let raf = 0;
    at(T.memStart, () => {
      const t0 = performance.now(), dur = (T.memEnd - T.memStart) * speed;
      const tick = () => {
        const p = Math.min(1, (performance.now() - t0) / dur);
        setMem(Math.round((MEM_K / 1024) * p) * 1024);
        if (p < 1) raf = requestAnimationFrame(tick);
        else setMemDone(true);
      };
      raf = requestAnimationFrame(tick);
    });

    at(T.floppy, () => sfx.play('floppy', { volume: 0.5 }));
    at(T.pnp, () => setPnp(true));
    T.ide.forEach((t, i) => at(t, () => setIde(i + 1)));
    T.ideResult.forEach((t, i) => at(t, () => setIdeDone(i + 1)));
    at(T.ide[0] + 60, () => sfx.seek(0.42, 1.1));
    at(T.ide[2] + 20, () => sfx.seek(0.1, 0.6));

    at(T.config, () => setScreen('config'));
    at(T.pci, () => setPci(true));
    at(T.dmi, () => { setDmi(0); sfx.seek(0.5, 0.9); });
    for (let i = 1; i <= T.dmiDots; i++) at(T.dmi + i * T.dmiStep, () => setDmi(i));
    at(T.blank, () => { setScreen('blank'); sfx.seek(1.6, 1.3); });
    at(T.graphics, () => { setScreen('black'); sfx.play('relay', { volume: 0.45 }); });
    at(T.done, bootDone);

    return () => { timers.forEach(clearTimeout); cancelAnimationFrame(raf); };
  }, [bootDone]);

  // any key or click skips (modifier shortcuts belong to the visitor's browser)
  useEffect(() => {
    const skip = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      bootDone();
    };
    window.addEventListener('keydown', skip);
    return () => window.removeEventListener('keydown', skip);
  }, [bootDone]);

  return (
    <div className="textmode" onPointerDown={bootDone} role="presentation" aria-label="Computer starting up">
      {screen === 'vga' && (
        <>
          <Row>AE-98 Graphics Adapter  BIOS Version 2.11.04</Row>
          <Row>Copyright (C) 1996-98 {MACHINE.vendor}  All Rights Reserved.</Row>
          <Row>8 MB SGRAM</Row>
          <Row />
          <Row><Cursor /></Row>
        </>
      )}

      {screen === 'bios' && (
        <>
          <div className="bios-logo" aria-hidden="true"><i /><i /><i /></div>
          <Row>      <b>Analog Echo Modular BIOS {MACHINE.biosVersion}, Release {MACHINE.biosDate}</b></Row>
          <Row>      Copyright (C) 1984-98, {MACHINE.vendor}</Row>
          <Row />
          <Row><span className="c">{MACHINE.model}</span>  BIOS Revision 1006</Row>
          <Row />
          <Row />
          <Row>Pentium II-MMX CPU at 400MHz</Row>
          <Row>Memory Test :  {String(mem).padStart(6, ' ')}K{memDone ? ' OK' : ''}{!pnp && !memDone && <Cursor />}</Row>
          <Row />
          {pnp && (
            <>
              <Row>Plug and Play BIOS Extension v1.0A</Row>
              <Row>Copyright (C) 1998, {MACHINE.vendor}</Row>
              {IDE.slice(0, ide).map(([ch, dev], i) => (
                <Row key={ch}>
                  {'   '}Detecting IDE {ch} ... {ideDone > i ? dev : ''}{ideDone === i && ide === i + 1 && <Cursor />}
                </Row>
              ))}
            </>
          )}
          <div className="bios-footer">
            <Row>Press <b>DEL</b> to enter SETUP, <b>ESC</b> to skip memory test</Row>
            <Row>{MACHINE.biosDate}-AE98-440BX-2A69KA0BC-00</Row>
          </div>
        </>
      )}

      {screen === 'config' && (
        <>
          <div className="bios-table">
            <div className="bios-table-title">System Configurations</div>
            <div className="bios-table-grid">
              <Row>CPU Type         : PENTIUM-II    Base Memory       :    640K</Row>
              <Row>Co-Processor     : Installed     Extended Memory   : {MEM_K - 1024}K</Row>
              <Row>CPU Clock        : 400MHz        Cache Memory      :    512K</Row>
            </div>
            <div className="bios-table-grid bios-table-rule">
              <Row>Diskette Drive A : 1.44M, 3.5 in. Display Type     : EGA/VGA</Row>
              <Row>Diskette Drive B : None           Serial Port(s)   : 3F8 2F8</Row>
              <Row>Pri. Master Disk : LBA ,Mode 4, 8455MB  Parallel Port(s) : 378</Row>
              <Row>Pri. Slave  Disk : None           DRAM Type        : SDRAM</Row>
              <Row>Sec. Master Disk : CDROM,Mode 4   Bank 0/1 DRAM    : 128MB</Row>
              <Row>Sec. Slave  Disk : None</Row>
            </div>
          </div>
          {pci && (
            <>
              <Row>PCI device listing.....</Row>
              <Row>Bus No. Device No. Func No. Vendor ID Device ID Device Class          IRQ</Row>
              <Row>--------------------------------------------------------------------------</Row>
              <Row>   0         7         2      8086      7112   Serial bus controller   11</Row>
              <Row>   0        15         0      10EC      8139   Network controller      10</Row>
              <Row>   1         0         0      5333      8A22   Display controller       9</Row>
            </>
          )}
          {dmi >= 0 && <Row>Verifying DMI Pool Data {'.'.repeat(dmi)}{dmi >= T.dmiDots ? '' : <Cursor />}</Row>}
        </>
      )}

      {screen === 'blank' && <Row><Cursor /></Row>}
    </div>
  );
}

function Row({ children }: { children?: ReactNode }) {
  return <div className="tm-row">{children ?? ' '}</div>;
}

function Cursor() {
  return <span className="tm-cursor">_</span>;
}
