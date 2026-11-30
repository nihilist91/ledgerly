import { FlexWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetData } from './data';

const BG = '#15181D';
const MUTED = '#9AA3AE';
const TEXT = '#F1F3F6';
const MINT = '#43D3A4';
const CORAL = '#FF9B7E';
const CHIP = '#1D2128';

/** Home-screen widget (Android). Pure layout — data comes from widgetData(). */
export function LedgerlyWidget({ d }: { d: WidgetData }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'ledgerly:///wallet' }}
      style={{ height: 'match_parent', width: 'match_parent', backgroundColor: BG, borderRadius: 24, padding: 14, flexDirection: 'column' }}
    >
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <TextWidget text={`${d.leftLabel} · ${d.month}`} style={{ fontSize: 12, color: MUTED }} maxLines={1} truncate="END" />
        <TextWidget
          text=" + "
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'ledgerly:///expense' }}
          style={{ fontSize: 16, fontWeight: 'bold', color: BG, backgroundColor: MINT, borderRadius: 12, paddingHorizontal: 6 }}
        />
      </FlexWidget>
      <TextWidget text={d.left} style={{ fontSize: 26, fontWeight: 'bold', color: d.negative ? CORAL : MINT, marginTop: 2 }} maxLines={1} />
      <TextWidget text={d.sub} style={{ fontSize: 11, color: MUTED }} maxLines={1} truncate="END" />
      {d.next ? <TextWidget text={`⏰ ${d.next}`} style={{ fontSize: 12, color: TEXT, marginTop: 6 }} maxLines={1} truncate="END" /> : null}
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'ledgerly:///souk' }}
        style={{ width: 'match_parent', flex: 1, marginTop: 8, backgroundColor: CHIP, borderRadius: 14, padding: 10, flexDirection: 'column' }}
      >
        <TextWidget text={`🛒 ${d.listTitle}`} style={{ fontSize: 12, fontWeight: 'bold', color: TEXT }} maxLines={1} />
        {d.items.length === 0 ? (
          <TextWidget text={d.empty} style={{ fontSize: 12, color: MUTED, marginTop: 4 }} maxLines={2} />
        ) : (
          d.items.map((it, i) => <TextWidget key={i} text={`○ ${it}`} style={{ fontSize: 12, color: TEXT, marginTop: 3 }} maxLines={1} truncate="END" />)
        )}
        {d.more > 0 ? <TextWidget text={`+${d.more}`} style={{ fontSize: 11, color: MUTED, marginTop: 2 }} /> : null}
      </FlexWidget>
    </FlexWidget>
  );
}
