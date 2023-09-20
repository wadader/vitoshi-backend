export interface CompletedPairsRecord {
  user_address: string;
  contestant: number;
  play_time: number;
  times_clicked: number;
}

export type TimesClickedAndPlayTime = [
  { times_clicked: number; play_time: number | null }
];

export type LastCardNumber = [{ last_card_pair_number_revealed: number }];

export type PairsRunningDetails = [
  {
    last_zone_clicked: number;
    is_pairs_running: boolean;
    times_clicked: number;
  }
];

export type ZoneClick = [
  { grid_pair_number: number; is_grid_zone_paired: boolean }
];

export type CardsCurrentlyRevealed = [{ cards_currently_revealed: number }];

export type PairsCompleted = [{ pairs_completed: number }];

export type Start_Time = [{ start_time: number }];
