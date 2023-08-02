interface ProfileRecordBase {
  user_address: string;
  user_name: string;
}

interface ProfileRecordWithLocation extends ProfileRecordBase {
  pfp_location: string;
}

interface ProfileRecordWithFilename {
  pfp_filename: string;
}

type ProfileFunction = "update" | "create";

export type {
  ProfileRecordWithLocation,
  ProfileRecordWithFilename,
  ProfileFunction,
};
