import { Alert } from 'react-native';
import { supabase } from './supabase';

// In-app account deletion (required by Apple and Google)
export function deleteAccount(signOut) {
  Alert.alert(
    'Delete your account?',
    'Your sign-in and membership are removed for good. Your clinic keeps your pets’ medical history.',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.rpc('delete_my_account');
          if (error) return Alert.alert('Not deleted', error.message);
          await signOut();
        },
      },
    ],
  );
}
