interface ProfileRecordBase {
  user_address: string;
  user_name: string;
}

interface ProfileRecordWithLocation extends ProfileRecordBase {
  pfp_location: string;
}

interface ProfileRecordWitFilename {
  pfp_filename: string;
}

export type { ProfileRecordWithLocation, ProfileRecordWitFilename };
