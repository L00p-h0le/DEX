import { useChainId, useConnection } from 'wagmi';
import { getDeployment } from '../config/deployments';

/**
 * The deployment the app should read from, plus network status.
 * - `chainId`: chain used for reads (wallet chain if supported by config, else the default chain)
 * - `isWrongNetwork`: wallet is connected to a chain where UNIDEX isn't available
 */
export function useDeployment() {
  const chainId = useChainId();
  const { chainId: walletChainId, isConnected } = useConnection();
  const deployment = getDeployment(chainId);
  const isWrongNetwork = isConnected && (walletChainId === undefined || getDeployment(walletChainId) === undefined);
  return { chainId, deployment, isWrongNetwork };
}
