import { describe, expect, it } from 'vitest';
import { BaseError, CallExecutionError, ExecutionRevertedError, RawContractError, UserRejectedRequestError } from 'viem';
import { getErrorMessage } from './errors.ts';

const EXPIRED = '0x203d82d8'; // DexRouter.Expired()

describe('getErrorMessage', () => {
  it('decodes revert data nested in a viem call error (mined-but-reverted replay)', () => {
    const err = new CallExecutionError(new RawContractError({ data: EXPIRED }), {});
    expect(getErrorMessage(err)).toMatch(/deadline passed/);
  });

  it('decodes a selector that only appears in a plain message', () => {
    expect(getErrorMessage(new Error(`Execution reverted with reason: custom error ${EXPIRED}.`))).toMatch(/deadline passed/);
    expect(getErrorMessage(new ExecutionRevertedError({ message: `custom error ${EXPIRED}` }))).toMatch(/deadline passed/);
  });

  it('recognises wallet rejections and passes other errors through', () => {
    expect(getErrorMessage(new UserRejectedRequestError(new Error('no')))).toBe('Request rejected in wallet.');
    expect(getErrorMessage(new BaseError('boom'))).toBe('boom');
    expect(getErrorMessage('??')).toBe('Something went wrong.');
  });
});
