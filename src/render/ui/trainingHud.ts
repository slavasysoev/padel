// The training's screen, in place of the scoreboard: the lesson, its keys and the passed strokes.
import { colors } from '../../config/render.js';
import { Align, drawText, textWidth } from '../../gfx/font.js';
import { drawPanel } from '../../gfx/primitives.js';
import { trainingState } from '../../game/state.js';
import { currentChapter, currentLesson, lessonGoal } from '../../game/match/training.js';
import { hudLayout, middleX, trainingLayout } from './layout.js';

/** The keys that change the lesson: only those that lead somewhere. */
function lessonKeysHint(): string {
  const hints = [];
  if (trainingState.lessonIndex < currentChapter().lessons.length - 1) {
    hints.push('N - NEXT LESSON');
  }
  if (trainingState.lessonIndex > 0) {
    hints.push('B - BACK');
  }
  return hints.join(', ');
}

export function drawTrainingHud(): void {
  const lesson = currentLesson();
  const layout = trainingLayout;
  const title = `${trainingState.lessonIndex + 1}/${currentChapter().lessons.length} ${lesson.title}`;
  const keys = lessonKeysHint();
  const widest = Math.max(
    ...[title, lesson.press, lesson.hint, keys].map((text) => textWidth(text)),
  );
  const width = widest + layout.padding * 2;
  drawPanel(
    Math.round(middleX - width / 2),
    hudLayout.y,
    width,
    layout.height,
    colors.scoreBackground,
    colors.scoreBorder,
  );
  drawText(title, middleX, hudLayout.y + layout.titleY, colors.accent, 1, Align.Center);
  drawText(lesson.press, middleX, hudLayout.y + layout.pressY, colors.text, 1, Align.Center);
  drawText(lesson.hint, middleX, hudLayout.y + layout.hintY, colors.textSoft, 1, Align.Center);

  const goal = lessonGoal(lesson);
  const pipsWidth = goal * (layout.pipSize + layout.pipGap) - layout.pipGap;
  for (let index = 0; index < goal; index++) {
    drawPanel(
      Math.round(middleX - pipsWidth / 2) + index * (layout.pipSize + layout.pipGap),
      hudLayout.y + layout.pipsY,
      layout.pipSize,
      layout.pipSize,
      index < trainingState.successes ? colors.accent : colors.scoreBackground,
      colors.textSoft,
    );
  }
  drawText(keys, middleX, hudLayout.y + layout.keysY, colors.textDim, 1, Align.Center);
}
