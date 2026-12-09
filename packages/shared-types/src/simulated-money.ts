import type {FiatCurrency} from './currencies';
export interface FiatAccountView {currency:FiatCurrency;bookedMinor:string;heldMinor:string;availableMinor:string;simulation:true}
export interface SimulationConfigView {enabled:boolean;allowed:boolean;simulation:true;reserveAddress:string|null;depositEnabled:boolean;withdrawalEnabled:boolean;depositCapAtomic:string;withdrawalCapAtomic:string;currencies:FiatCurrency[];workerOnline:boolean}
