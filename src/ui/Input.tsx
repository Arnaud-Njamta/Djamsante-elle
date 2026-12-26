// Champ de saisie des écrans privés : écrire compte comme une activité et repousse le verrouillage (C2).
import { TextInput, type TextInputProps } from 'react-native';
import { useSession } from '../state/session';

export function Input({ onChangeText, ...props }: TextInputProps) {
  const { touched } = useSession();
  return (
    <TextInput
      {...props}
      onChangeText={(v) => {
        touched();
        onChangeText?.(v);
      }}
    />
  );
}
