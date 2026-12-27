import 'dart:io';
import 'dart:ui' as ui;

import 'package:argos_app/app.dart';
import 'package:argos_app/core/router/app_router.dart';
import 'package:argos_app/core/utils/shot_clock.dart';
import 'package:argos_app/features/auth/presentation/providers/session_controller.dart';
import 'package:argos_app/features/guest/presentation/providers/guest_session.dart';
import 'package:argos_app/features/tasks/data/mock/tasks_mock_routes.dart';
import 'package:argos_app/features/uploads/data/mock/files_mock_routes.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';

import 'helpers/harness.dart';

final _fotos = Platform.environment['FOTOS']!;
final _out = Platform.environment['SALIDA']!;
const _task = 'task-u-ana-2026-12-26-1';

Future<void> _font(String family, List<String> files) async {
  final l = FontLoader(family);
  for (final f in files) {
    l.addFont(File(f).readAsBytes().then((b) => ByteData.view(b.buffer)));
  }
  await l.load();
}

class Shot {
  const Shot(this.name, this.who, this.hour, this.minute, this.route, {this.scene = 1, this.done = 0, this.scroll = 0, this.act});
  final String name;
  final String who;
  final int hour;
  final int minute;
  final String route;
  final int scene;
  final int done;
  final double scroll;
  final Future<void> Function(WidgetTester t)? act;
}

final shots = <Shot>[
  const Shot('salida', 'ana@argos.demo', 11, 0, '/home/today', scene: 0),
  const Shot('detalle', 'ana@argos.demo', 11, 0, '/tasks/$_task', scene: 0),
  const Shot('limpieza', 'ana@argos.demo', 11, 40, '/tasks/$_task/run', done: 5),
  const Shot('incidencia', 'luis@argos.demo', 12, 30, '/tickets/tk-42', done: 8),
  const Shot('cierre', 'ana@argos.demo', 14, 5, '/tasks/$_task/close', done: 14),
  const Shot('llegada', 'sofia@argos.demo', 15, 0, '/reservations/res-lucia', scene: 4),
  const Shot('huesped', 'guest', 15, 0, '/guest', scene: 4),
  const Shot('supervisora', 'sofia@argos.demo', 11, 0, '/home/today', scene: 0),
  const Shot('equipo', 'sofia@argos.demo', 12, 30, '/home/team', done: 8),
  const Shot('hoyana', 'ana@argos.demo', 11, 0, '/home/today', scene: 0),
  const Shot('tickets', 'luis@argos.demo', 12, 30, '/home/tickets', done: 8),
  const Shot('semana', 'ana@argos.demo', 11, 0, '/home/week', scene: 0),
  const Shot('reservas', 'sofia@argos.demo', 15, 0, '/home/reservations', scene: 4),
];

void main() {
  final only = Platform.environment['SHOTS']?.split(',');
  setUpAll(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    await _font('Verdana', ['C:/Windows/Fonts/verdana.ttf', 'C:/Windows/Fonts/verdanab.ttf']);
    await _font('MaterialIcons', ['C:/flutter/bin/cache/artifacts/material_fonts/materialicons-regular.otf']);
    await _font('monospace', ['C:/Windows/Fonts/consola.ttf', 'C:/Windows/Fonts/consolab.ttf']);
    await _font('Geneva', ['C:/flutter/bin/cache/artifacts/material_fonts/roboto-regular.ttf']);
    await _font('sans-serif', ['C:/Windows/Fonts/seguisym.ttf']);
    Directory(_out).createSync(recursive: true);
  });

  for (final s in shots) {
    if (only != null && !only.contains(s.name)) continue;
    testWidgets(s.name, (tester) async {
      debugDisableShadows = false;
      tester.view
        ..devicePixelRatio = 3
        ..physicalSize = const Size(390 * 3, 844 * 3)
        ..padding = const FakeViewPadding(top: 50 * 3, bottom: 24 * 3)
        ..viewPadding = const FakeViewPadding(top: 50 * 3, bottom: 24 * 3);
      addTearDown(tester.view.reset);
      final at = DateTime(2026, 12, 26, s.hour, s.minute);
      shotNow = () => at;
      shotScene = s.scene;
      shotDone = s.done;
      mockFileLocalPaths
        ..clear()
        ..addAll({'f-cama': '$_fotos/cama.jpg', 'f-sala': '$_fotos/sala.jpg', 'f-toa': '$_fotos/sala.jpg'});
      mockStoredFiles.clear();
      if (s.done > 1) mockStoredFiles['f-cama'] = const MockStoredFile('task_checklist_item', '$_task-i1', 'checklist');
      if (s.done > 6) mockStoredFiles['f-toa'] = const MockStoredFile('task_checklist_item', '$_task-i6', 'checklist');
      if (s.done > 13) mockStoredFiles['f-sala'] = const MockStoredFile('task_checklist_item', '$_task-i13', 'checklist');

      final harness = Harness(now: at);
      final c = harness.container();
      await tester.runAsync(() async {
        await booted(c);
        if (s.who == 'guest') {
          await c.read(guestSessionProvider.notifier).signIn(token: 'demo-huesped');
          return;
        }
        await c.read(sessionControllerProvider.notifier).login(s.who, demoPassword);
        if (s.who.startsWith('sofia')) await c.read(sessionControllerProvider.notifier).chooseTenant('7c1d0f2e-0001-4a51-9a0e-6a3f1c000001', remember: false);
        c.read(sessionControllerProvider.notifier).finishQuickUnlockOffer();
      });
      final key = GlobalKey();
      await tester.pumpWidget(
        RepaintBoundary(key: key, child: UncontrolledProviderScope(container: c, child: const ArgosApp())),
      );
      Future<void> settle([int n = 14]) async {
        for (var i = 0; i < n; i++) {
          await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 25)));
          await tester.pump(const Duration(milliseconds: 120));
        }
      }

      await settle(6);
      final router = c.read(appRouterProvider);
      if (s.route.startsWith('/home') || s.who == 'guest') {
        router.go(s.route);
      } else {
        router.go('/home/today');
        await settle(4);
        router.push(s.route).ignore();
      }
      await settle();
      if (s.scroll > 0) {
        await tester.drag(find.byType(Scrollable).first, Offset(0, -s.scroll));
        await settle(4);
      }
      if (s.act != null) await s.act!(tester);
      await tester.runAsync(() async {
        final b = key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
        final img = await b.toImage(pixelRatio: 3);
        final data = await img.toByteData(format: ui.ImageByteFormat.png);
        File('$_out/${s.name}.png').writeAsBytesSync(data!.buffer.asUint8List());
      });
      await tester.pumpWidget(const SizedBox());
      await tester.pump(const Duration(seconds: 1));
      await tester.pump(const Duration(minutes: 11));
      debugDisableShadows = true;
    });
  }
}
