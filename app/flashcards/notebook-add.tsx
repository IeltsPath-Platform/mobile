import { Redirect } from 'expo-router';

/** "Thêm từ" in the notebook opens the same full-screen dictionary. */
export default function NotebookAddScreen() {
  return <Redirect href="/flashcards/dictionary" />;
}
