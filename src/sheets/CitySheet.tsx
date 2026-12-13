import { CITIES } from '../prayer';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Footnote, Group, Icon, Row, SectionTitle, Sheet } from '../ui';

/** Pick the area whose prayer times are used (a checkmark list, like iOS Settings). */
export function CitySheet(props: { visible: boolean; onClose: () => void }) {
  const { data, update } = useStore();
  const t = useTheme();
  return (
    <Sheet visible={props.visible} title="Area" onClose={props.onClose}>
      <SectionTitle>Your parents' area</SectionTitle>
      <Group inset={16}>
        {CITIES.map((c) => (
          <Row
            key={c.key}
            title={c.name}
            chevron={false}
            right={data.settings.city === c.key ? <Icon name="checkmark" size={17} color={t.accent} weight="semibold" /> : undefined}
            onPress={() => {
              update((d) => ({ ...d, settings: { ...d.settings, city: c.key } }));
              props.onClose();
            }}
          />
        ))}
      </Group>
      <Footnote>
        Maghrib times are worked out on your phone for this area and may differ from JAKIM by a minute or two.
      </Footnote>
    </Sheet>
  );
}
