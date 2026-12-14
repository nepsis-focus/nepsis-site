import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { App, Page, Navbar, Block, BlockTitle, List, ListItem, Toggle, Segmented, SegmentedButton, Button, Tabbar, TabbarLink, Sheet, Toolbar, Link } from 'konsta/react';
import { House, Timer, ChartColumn, Crown, Menu, Flame, CalendarDays, BookOpen, Users, Music, Apple, Mail } from 'lucide-react';

import './index.css';
import './app.css';

const NAV = [
  { id: 'home', label: 'Αρχική', Icon: House },
  { id: 'timer', label: 'Timer', Icon: Timer },
  { id: 'progress', label: 'Πρόοδος', Icon: ChartColumn },
  { id: 'plus', label: 'Nepsis+', Icon: Crown },
  { id: 'menu', label: 'Μενού', Icon: Menu },
];

function Root() {
  const [tab, setTab] = useState('home');
  const [dur, setDur] = useState(25);
  const [sheet, setSheet] = useState(false);
  const [sounds, setSounds] = useState(true);
  return (
    <App theme="ios" safeAreas>
      <Page>
        <Navbar large title="Nepsis" subtitle="Εστίαση, ένα βήμα τη φορά" />
        <BlockTitle>Σήμερα</BlockTitle>
        <Block strong inset className="focus-card">
          <div className="focus-eyebrow">ΤΟ ΕΝΑ ΠΡΑΓΜΑ</div>
          <h2>Τι θα κάνεις τώρα;</h2>
          <Segmented strong>
            {[5, 10, 25, 45, 60].map((d) => (
              <SegmentedButton key={d} active={dur === d} onClick={() => setDur(d)}>{d}′</SegmentedButton>
            ))}
          </Segmented>
          <Button large rounded onClick={() => setTab('timer')}>Ξεκίνα {dur} λεπτά</Button>
        </Block>
        <BlockTitle>Η πρόοδός σου</BlockTitle>
        <List strong inset>
          <ListItem title="Σερί" after="3 ημέρες" media={<Flame />} />
          <ListItem title="Αυτή την εβδομάδα" after="2ω 15λ" media={<ChartColumn />} />
          <ListItem title="Επόμενο μάθημα" after="Αύριο 10:00" media={<CalendarDays />} />
        </List>
        <BlockTitle>Γρήγορα</BlockTitle>
        <List strong inset>
          <ListItem link title="Βιβλιοθήκη" media={<BookOpen />} />
          <ListItem link title="Κοινότητα Discord" media={<Users />} />
          <ListItem title="Ήχοι εστίασης" media={<Music />}
            after={<Toggle checked={sounds} onChange={() => setSounds(!sounds)} />} />
          <ListItem link title="Σύνδεση" onClick={() => setSheet(true)} />
        </List>
        <div className="tabbar-space" />
        <Tabbar labels icons className="nepsis-tabbar">
          {NAV.map(({ id, label, Icon }) => (
            <TabbarLink key={id} active={tab === id} onClick={() => setTab(id)}
              icon={<Icon />} label={label} />
          ))}
        </Tabbar>
        <Sheet opened={sheet} onBackdropClick={() => setSheet(false)}>
          <Toolbar><div className="left" /><div className="right">
            <Link onClick={() => setSheet(false)}>Κλείσιμο</Link></div></Toolbar>
          <Block>
            <h2 className="sheet-title">Καλώς ήρθες στο Nepsis</h2>
            <Button large rounded className="apple-btn"><Apple /> Συνέχεια με Apple</Button>
            <Button large rounded outline><Mail /> Συνέχεια με email</Button>
          </Block>
        </Sheet>
      </Page>
    </App>
  );
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><Root /></React.StrictMode>);
