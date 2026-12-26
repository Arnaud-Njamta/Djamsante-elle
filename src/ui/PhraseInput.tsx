// Champ des mots de secours : pas de correction, pas de suggestion, pas de majuscule automatique.
import type { TextInputProps } from 'react-native';
import { useSession } from '../state/session';
import { Input } from './Input';
import { font, radius } from './theme';

export function PhraseInput(props: TextInputProps) {
  const { palette: p } = useSession();
  return (
    <Input
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="off"
      spellCheck={false}
      importantForAutofill="no"
      placeholderTextColor={p.muted}
      {...props}
      style={[{ borderWidth: 1, borderColor: p.line, borderRadius: radius.chip, padding: 14, fontFamily: font.medium, fontSize: 18, color: p.ink, backgroundColor: p.surface }, props.style]}
    />
  );
}
