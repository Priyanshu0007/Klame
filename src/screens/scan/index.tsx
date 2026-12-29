import { useIsFocused, useNavigation, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState, type ComponentRef, type RefObject } from 'react';
import { Alert, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useCameraDevice,
  useCameraPermission,
  usePhotoOutput,
  type CameraDevice,
  type CameraRef,
  type FlashMode,
} from 'react-native-vision-camera';

import { AppText } from '@/components/app-text';
import { Button, RoundButton } from '@/components/button';
import { EdgeSwipe } from '@/components/edge-swipe';
import { PressScale } from '@/components/press-scale';
import { SegmentedControl } from '@/components/segmented-control';
import { useAddFiles } from '@/components/sheets/add-files';
import { haptics } from '@/haptics';
import { useAppActive } from '@/hooks/use-app-active';
import { useBackButton } from '@/hooks/use-back-button';
import { cornerNames } from '@/scan/corners';
import { makePage } from '@/scan/make-page';
import { clearScans, dropPage, newPages } from '@/scan/scan-files';
import { useAppDispatch, useAppSelector, useAppStore } from '@/store';
import { scanCleared, scanPageAdded, scanPageChanged, type ScanPage } from '@/store/scan-slice';
import { selectFolder, selectScanPage } from '@/store/selectors';
import { autoCaptureSet } from '@/store/settings-slice';
import { AlwaysDark, folderColors, folderInk, palettes, paper, radius, space, touchSize } from '@/theme';
import { countLabel } from '@/utils/format';

import { CameraAccess, Message, NoCamera } from './camera-access';
import { LandingPage, type Frame } from './landing-page';
import { barHeight, viewfinderFrame } from './layout';
import { PageStack } from './page-stack';
import { Shutter } from './shutter';
import { usePageFinder } from './use-page-finder';
import { Viewfinder } from './viewfinder';

type Kind = ScanPage['kind'];
/** `asking` is while the question about leaving is open. */
type Stage = 'scanning' | 'asking' | 'closed';

const kinds: { value: Kind; label: string }[] = [
  { value: 'page', label: 'Document' },
  { value: 'photo', label: 'Photo' },
];

const flashes = {
  off: { next: 'auto', icon: 'flashOff', label: 'Flash is off' },
  auto: { next: 'on', icon: 'flashAuto', label: 'Flash is automatic' },
  on: { next: 'off', icon: 'flashOn', label: 'Flash is on' },
} as const satisfies Record<FlashMode, object>;

type Props = {
  /** The folder the pages will go into, when scanning started there. */
  into?: string;
  /** A page to take again. */
  retake?: string;
};

export function ScanScreen({ into, retake }: Props) {
  const router = useRouter();
  const store = useAppStore();
  const dispatch = useAppDispatch();
  const permission = useCameraPermission();
  const device = useCameraDevice('back');
  const focused = useIsFocused();
  const [attempt, setAttempt] = useState(0);
  const [problem, setProblem] = useState(false);
  const [asking, setAsking] = useState(false);
  const stage = useRef<Stage>('scanning');

  const ask = (next: boolean) => {
    stage.current = next ? 'asking' : 'scanning';
    setAsking(next);
  };
  const close = () => {
    stage.current = 'closed';
    clearScans();
    dispatch(scanCleared());
    router.back();
  };
  /** Pages that are not saved are gone for good, so leaving asks first. */
  const leave = () => {
    if (stage.current !== 'scanning') return;
    if (retake) {
      router.navigate({ pathname: '/(home)/scan/review', params: { into, at: retake } });
      return;
    }
    const count = store.getState().scan.pages.length + newPages.count();
    if (count === 0) {
      close();
      return;
    }
    ask(true);
    haptics.attention();
    Alert.alert(
      count === 1 ? 'Discard this page?' : `Discard ${count} pages?`,
      'What you scanned has not been saved yet.',
      [
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            haptics.removed();
            close();
          },
        },
        { text: 'Keep scanning', style: 'cancel', onPress: () => ask(false) },
      ]
    );
  };
  useBackButton(leave);

  const { chooseFiles, sheets } = useAddFiles({ into, onAdded: close });

  return (
    <AlwaysDark value>
      <EdgeSwipe onBack={leave}>
        <View style={styles.screen}>
          {focused && <StatusBar style="light" />}
          {!permission.hasPermission ? (
            <CameraAccess permission={permission} onChooseFiles={() => void chooseFiles()} />
          ) : problem ? (
            <Message title="The camera stopped" text="Another app may be using it. Close that app, then try again.">
              <Button
                title="Try again"
                onPress={() => {
                  setProblem(false);
                  setAttempt((last) => last + 1);
                }}
              />
            </Message>
          ) : device ? (
            <Scanner
              key={attempt}
              device={device}
              into={into}
              retake={retake}
              stage={stage}
              paused={asking}
              onProblem={() => setProblem(true)}
            />
          ) : (
            // Phones take a moment to list their cameras.
            <Animated.View entering={FadeIn.delay(1200)} style={styles.screen}>
              <NoCamera onChooseFiles={() => void chooseFiles()} />
            </Animated.View>
          )}
          <CloseButton onPress={leave} />
          {sheets}
        </View>
      </EdgeSwipe>
    </AlwaysDark>
  );
}

function CloseButton({ onPress }: { onPress: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.close, { top: insets.top + space.sm }]}>
      <RoundButton icon="close" label="Close the camera" variant="glass" color={paper} onPress={onPress} />
    </View>
  );
}

type ScannerProps = Props & {
  device: CameraDevice;
  /** Read when a picture is ready, which can be after the camera was closed. */
  stage: RefObject<Stage>;
  /** Takes no pictures while a question is open. */
  paused: boolean;
  onProblem: () => void;
};
type Landing = { page: ScanPage; from: Frame; to: Frame };

function Scanner({ device, into, retake, stage, paused, onProblem }: ScannerProps) {
  const router = useRouter();
  const navigation = useNavigation();
  const store = useAppStore();
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const focused = useIsFocused();
  const appActive = useAppActive();
  const folder = useAppSelector((state) => (into ? selectFolder(state, into) : undefined));
  const pages = useAppSelector((state) => state.scan.pages);
  const retaken = useAppSelector((state) => (retake ? selectScanPage(state, retake) : undefined));
  const auto = useAppSelector((state) => state.settings.autoCapture);

  const [chosenKind, setKind] = useState<Kind>('page');
  const kind = retaken?.kind ?? chosenKind;
  const [flash, setFlash] = useState<FlashMode>('off');
  const [capturing, setCapturing] = useState(false);
  const [making, setMaking] = useState(0);
  const [landing, setLanding] = useState<Landing>();
  const camera = useRef<CameraRef>(null);
  const stack = useRef<ComponentRef<typeof View>>(null);
  const taking = useRef(false);
  /** Pages are made one after the other, so they stay in the order they were taken. */
  const queue = useRef(Promise.resolve());
  const blink = useSharedValue(0);

  const frame = viewfinderFrame(window, insets);
  const color = folder ? folderColors[folder.color].front : paper;
  const active = focused && appActive && !paused;

  const photoOutput = usePhotoOutput({ containerFormat: 'jpeg', quality: 0.92 });

  const make = async (path: string, seen: Frame) => {
    const { look } = store.getState().scan;
    const { page, found } = await makePage(path, kind, look);
    if (stage.current === 'closed') {
      dropPage(page);
      return;
    }
    // Someone may be on the next screen by now, or about to leave.
    const inFront = navigation.isFocused() && stage.current === 'scanning';
    if (retaken) {
      const { id, kind: _, ...changes } = page;
      dispatch(scanPageChanged({ id: retaken.id, changes: { ...changes, look: retaken.look } }));
      if (inFront) router.navigate({ pathname: '/(home)/scan/review', params: { into, at: retaken.id } });
      return;
    }
    if (inFront && kind === 'page' && !found) {
      haptics.attention();
      dispatch(scanPageAdded(page));
      router.navigate({ pathname: '/(home)/scan/edges/[id]', params: { id: page.id, fresh: '1' } });
      return;
    }
    if (!inFront || reducedMotion || !stack.current) {
      dispatch(scanPageAdded(page));
      return;
    }
    stack.current.measureInWindow((x, y, width, height) => {
      setLanding({ page, from: fitInto(seen, page.ratio), to: { x, y, width, height } });
      dispatch(scanPageAdded(page));
    });
  };

  /** A failure is worth telling only while the scan is still there. */
  const tell = (title: string, text: string) => {
    if (stage.current === 'closed') return;
    haptics.failed();
    Alert.alert(title, text);
  };

  const capture = async () => {
    taking.current = true;
    setCapturing(true);
    try {
      const photo = await photoOutput.capturePhotoToFile(
        { flashMode: device.hasFlash ? flash : 'off' },
        {
          onWillCapturePhoto: () => {
            blink.set(withSequence(withTiming(0.85, { duration: 50 }), withTiming(0, { duration: 220 })));
          },
          // Not before: the phone would shake while the picture is taken, and blur small print.
          onDidCapturePhoto: haptics.shutter,
        }
      );
      finder.taken();
      return photo.filePath;
    } catch {
      finder.startOver();
      tell('The picture could not be taken', 'Please try again.');
      return undefined;
    } finally {
      taking.current = false;
      setCapturing(false);
    }
  };

  const takePage = async () => {
    const corners = finder.current();
    const path = await capture();
    if (path === undefined) return;
    const seen = corners && kind === 'page' ? boxAround(corners, frame) : frame;
    setMaking((count) => count + 1);
    queue.current = queue.current
      .then(() => make(path, seen))
      .catch(() =>
        tell('This page could not be kept', 'Check that this phone has free space, then take it again.')
      )
      .finally(() => setMaking((count) => count - 1));
    await queue.current;
  };

  const take = () => {
    if (!taking.current && active) void newPages.track(takePage());
  };

  const finder = usePageFinder(camera, {
    finding: kind === 'page' && active,
    retake,
    auto: auto && kind === 'page',
    width: frame.width,
    height: frame.height,
    onStill: take,
  });

  const hint =
    kind === 'photo'
      ? undefined
      : {
          nothing: 'Point at a page',
          far: 'Move closer',
          page: auto ? 'Hold still' : 'Page found',
          taken: 'Show the next page',
        }[finder.sight];

  const review = () => router.navigate({ pathname: '/(home)/scan/review', params: into ? { into } : {} });
  const { next, icon, label } = flashes[flash];

  return (
    <View style={styles.screen}>
      <View style={[styles.bar, { top: insets.top + space.sm }]}>
        {kind === 'page' && (
          <PressScale
            accessibilityRole="switch"
            accessibilityLabel="Take pages by itself"
            accessibilityState={{ checked: auto }}
            onPress={() => {
              haptics.tick();
              dispatch(autoCaptureSet(!auto));
            }}
            style={[styles.auto, auto && styles.autoOn]}>
            <AppText variant="label" maxFontSizeMultiplier={1.3} style={{ color: auto ? folderInk : paper }}>
              Auto
            </AppText>
          </PressScale>
        )}
        {device.hasFlash && (
          <RoundButton
            icon={icon}
            label={`${label}. Change`}
            variant="glass"
            color={paper}
            onPress={() => {
              haptics.tick();
              setFlash(next);
            }}
          />
        )}
      </View>

      <Animated.View
        entering={FadeIn}
        style={[styles.viewfinder, { left: frame.x, top: frame.y, width: frame.width, height: frame.height }]}>
        <Viewfinder
          ref={camera}
          device={device}
          // Stays on until the picture is taken, even when the next screen is already opening.
          active={appActive && (focused || capturing)}
          outputs={[photoOutput, finder.output]}
          turnsWithPhone={kind === 'photo'}
          outline={finder.outline}
          shown={finder.shown}
          blink={blink}
          color={color}
          hint={hint}
          onFocus={(point) => void camera.current?.focusTo(point).catch(() => {})}
          onZoom={(zoom) => void camera.current?.controller?.setZoom(zoom).catch(() => {})}
          onProblem={onProblem}
        />
      </Animated.View>

      <View style={[styles.controls, { top: frame.y + frame.height, bottom: insets.bottom }]}>
        <View style={styles.kinds}>
          {!retaken && (
            <SegmentedControl label="What to take" on="ground" options={kinds} value={kind} onChange={setKind} />
          )}
        </View>
        <View style={styles.row}>
          <View style={styles.side}>
            {!retaken && (
              <PageStack
                ref={stack}
                pages={landing ? pages.filter((page) => page.id !== landing.page.id) : pages}
                making={making > 0 || landing !== undefined}
                onPress={review}
              />
            )}
          </View>
          <Shutter
            label={kind === 'page' ? 'Scan the page' : 'Take a photo'}
            progress={finder.progress}
            color={color}
            onPress={take}
          />
          <View style={styles.side}>
            {pages.length > 0 && !retaken && (
              <Animated.View entering={FadeIn}>
                <RoundButton
                  icon="check"
                  label={`Done. Review ${countLabel(pages.length, 'page')}`}
                  size={56}
                  onPress={review}
                />
              </Animated.View>
            )}
          </View>
        </View>
      </View>

      {landing && (
        <LandingPage
          key={landing.page.id}
          uri={landing.page.flat}
          from={landing.from}
          to={landing.to}
          onLanded={() => setLanding(undefined)}
        />
      )}
    </View>
  );
}

/** The upright box around a page in the viewfinder, measured from the screen's top left. */
function boxAround(corners: NonNullable<ReturnType<ReturnType<typeof usePageFinder>['current']>>, frame: Frame): Frame {
  const xs = cornerNames.map((name) => corners[name].x);
  const ys = cornerNames.map((name) => corners[name].y);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return { x: frame.x + left, y: frame.y + top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
}

/** The largest frame of this shape inside another, in its middle. */
function fitInto(frame: Frame, ratio: number): Frame {
  const width = Math.min(frame.width, frame.height * ratio);
  const height = width / ratio;
  return { x: frame.x + (frame.width - width) / 2, y: frame.y + (frame.height - height) / 2, width, height };
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palettes.dark.ground },
  close: { position: 'absolute', left: space.lg },
  bar: {
    position: 'absolute',
    right: space.lg,
    height: barHeight - space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  auto: {
    height: touchSize,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.round,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  autoOn: { backgroundColor: paper },
  viewfinder: {
    position: 'absolute',
    overflow: 'hidden',
    borderRadius: radius.folder,
    borderCurve: 'continuous',
    backgroundColor: '#000000',
  },
  controls: { position: 'absolute', left: 0, right: 0, justifyContent: 'space-evenly' },
  kinds: { width: 236, minHeight: touchSize, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  side: { flex: 1, alignItems: 'center' },
});
