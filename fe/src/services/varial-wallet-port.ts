import * as sdk from '@stellar/varial-sdk';
import type { WalletPort } from './wallet-adapter';
export const varialWalletPort:WalletPort={
  isConnected:sdk.isConnected,requestAccess:sdk.requestAccess,getAddress:sdk.getAddress,getNetworkDetails:sdk.getNetworkDetails,
  signTransaction:sdk.signTransaction,signMessage:sdk.signMessage,disconnect:sdk.disconnect,
  watch(callback) {
    const watcher=new sdk.WatchWalletChanges(1000);
    watcher.watch(value=>callback(value.error ? null : {address:value.address,networkPassphrase:value.networkPassphrase}));
    return()=>watcher.stop();
  },
};
