export const TESTNET_PASSPHRASE = 'Test SDF Network ; September 2015';
export interface WalletSession { address: string; networkPassphrase: string }
export type SigningRecovery='pending'|'reconnect'|null;
export interface WalletAdapter {
  readonly reuseSignedXdr?:boolean;
  readonly signingRecovery?:SigningRecovery;
  connect(): Promise<WalletSession>;
  signTransaction(xdr: string, networkPassphrase: string): Promise<string>;
  signMessage(message: string): Promise<string>;
  disconnect(): Promise<void>;
  subscribe(listener: (session: WalletSession | null) => void): () => void;
  contextGuard(address:string):()=>Promise<void>;
}
export interface WalletPort {
  readonly reuseSignedXdr?:boolean;
  readonly signingRecovery?:SigningRecovery;
  isConnected(): Promise<{isConnected:boolean;error?:unknown}>;
  requestAccess(): Promise<{address:string;error?:unknown}>;
  getAddress(): Promise<{address:string;error?:unknown}>;
  getNetworkDetails(): Promise<{networkPassphrase:string;error?:unknown}>;
  signTransaction(xdr:string, options:{networkPassphrase:string;address:string}): Promise<{signedTxXdr:string;signerAddress:string;error?:unknown}>;
  signMessage(message:string, options:{networkPassphrase:string;address:string}): Promise<{signedMessage:string | Uint8Array | null;signerAddress:string;error?:unknown}>;
  disconnect(): Promise<{error?:unknown}>;
  watch?(callback:(session:WalletSession | null)=>void):()=>void;
}
