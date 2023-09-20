export interface CompletedSliderRecord {
  times_clicked: number;
  play_time: number;
  user_address: string;
  contestant: number;
}

export type ContestantScore = [
  { times_clicked: number; play_time: number | null }
];

export type TimesClicked = [{ times_clicked: number }];

export type Is_SliderRunning = [{ is_slider_running: boolean }];

export type SliderPieces = {
  slider_piece_number: number;
  slider_zone_number: number;
}[];

export type Start_Time = [{ start_time: number }];
