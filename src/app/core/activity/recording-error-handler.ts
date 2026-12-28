import { ErrorHandler, Injectable, inject } from '@angular/core';
import { ActivityRecorder } from './activity-recorder';

/** Las fallas de la web siguen saliendo en la consola y además quedan anotadas. */
@Injectable()
export class RecordingErrorHandler extends ErrorHandler {
  private readonly recorder = inject(ActivityRecorder);

  override handleError(error: unknown): void {
    this.recorder.error(error);
    super.handleError(error);
  }
}
