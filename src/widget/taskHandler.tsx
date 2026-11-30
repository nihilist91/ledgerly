import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { widgetData } from './data';
import { LedgerlyWidget } from './LedgerlyWidget';

export const WIDGET_NAME = 'Ledgerly';

/** Runs headless when Android asks the widget to draw (added, resized, periodic update). */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
      props.renderWidget(<LedgerlyWidget d={widgetData()} />);
      break;
    default:
      break;
  }
}
