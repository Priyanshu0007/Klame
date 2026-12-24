import { createWork } from './work';

/** Work that ends when the test says so. */
function open() {
  let end!: () => void;
  let fail!: (error: Error) => void;
  const work = new Promise<void>((resolve, reject) => {
    end = resolve;
    fail = reject;
  });
  return { work, end, fail };
}

/** Lets everything that is ready run. */
const breathe = () => new Promise<void>((resolve) => setImmediate(() => resolve()));

test('counts what has started and not ended', async () => {
  const work = createWork();
  const [a, b] = [open(), open()];
  void work.track(a.work);
  void work.track(b.work);
  expect(work.count()).toBe(2);
  a.end();
  await breathe();
  expect(work.count()).toBe(1);
  b.end();
  await breathe();
  expect(work.count()).toBe(0);
});

test('hands back what the work gives', async () => {
  expect(await createWork().track(Promise.resolve('page'))).toBe('page');
});

test('waits for work that starts while it waits', async () => {
  const work = createWork();
  const [first, second] = [open(), open()];
  void work.track(first.work.then(() => void work.track(second.work)));
  let over = false;
  void work.settled().then(() => (over = true));

  first.end();
  await breathe();
  expect(over).toBe(false);
  second.end();
  await breathe();
  expect(over).toBe(true);
});

test('work that fails is over too, and its error still arrives', async () => {
  const work = createWork();
  const { work: broken, fail } = open();
  const result = work.track(broken);
  fail(new Error('The phone is full'));
  await expect(result).rejects.toThrow('The phone is full');
  await work.settled();
  expect(work.count()).toBe(0);
});

test('nothing to wait for is over at once', async () => {
  await expect(createWork().settled()).resolves.toBeUndefined();
});
