import { tapFolder } from './tap-folder';

describe('tapFolder', () => {
  it('opens a folder when none is open', () => {
    expect(tapFolder(null, 'a')).toBe('open');
  });

  it('turns a folder around while it closes', () => {
    expect(tapFolder({ id: 'a', phase: 'closing' }, 'a')).toBe('open');
  });

  it('opens another folder once the closing one is shut', () => {
    expect(tapFolder({ id: 'a', phase: 'closing' }, 'b')).toBe('wait');
  });

  // Starting over would lose that the folder has arrived, and leave it open with no way back.
  it('ignores a second tap on a folder that is opening', () => {
    expect(tapFolder({ id: 'a', phase: 'opening' }, 'a')).toBe('ignore');
    expect(tapFolder({ id: 'a', phase: 'opening', arrived: true }, 'a')).toBe('ignore');
  });

  // Starting over would shut the folder behind its own screen, so Back had nothing to close.
  it('ignores a second tap on a folder that has landed', () => {
    expect(tapFolder({ id: 'a', phase: 'landed' }, 'a')).toBe('ignore');
  });

  it('ignores other folders while one opens', () => {
    expect(tapFolder({ id: 'a', phase: 'opening' }, 'b')).toBe('ignore');
    expect(tapFolder({ id: 'a', phase: 'landed' }, 'b')).toBe('ignore');
  });
});
