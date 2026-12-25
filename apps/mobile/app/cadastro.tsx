import { useLocalSearchParams } from 'expo-router';
import { Access } from '../src/ui/access';
export default function SignUp() { const { p } = useLocalSearchParams<{ p?: string }>(); return <Access mode="cadastro" role={p === 'avaliador' ? 'avaliador' : 'comprador'} />; }
