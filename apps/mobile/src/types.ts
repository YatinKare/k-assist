import type { Helper } from './data';
export type OpenHelper = (helper: Helper, sourceTag: number) => void;
export type HomeProps = { onOpen: OpenHelper };
