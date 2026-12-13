-- Retire DuskVorn Launchpad storage.
-- Referral signup attribution ("Referral") and ordinary Solana/USDC payment data
-- are intentionally preserved. This migration only drops Launchpad-owned records.
DROP TABLE IF EXISTS
  "TokenVolumeSyncState",
  "AnalyticsSnapshot",
  "GraduationEvent",
  "TokenTrade",
  "LiquidityEvent",
  "TokenPool",
  "AirdropRecipient",
  "Airdrop",
  "IdoWhitelistApplication",
  "IdoCampaign",
  "DaoVoteChallenge",
  "DaoVote",
  "DaoProposal",
  "Dao",
  "FarmingRewardDeposit",
  "FarmingPosition",
  "FarmingPool",
  "NftStakingRewardDeposit",
  "NftStakingPosition",
  "NftStakingPool",
  "LaunchedNft",
  "StakingRewardDeposit",
  "StakingPosition",
  "StakingPool",
  "VestingRelease",
  "VestingContract",
  "LaunchedToken",
  "ReferralCommission"
CASCADE;

DROP TYPE IF EXISTS "TokenVenue" CASCADE;
DROP TYPE IF EXISTS "VestingContractStatus" CASCADE;
DROP TYPE IF EXISTS "StakingPositionStatus" CASCADE;
DROP TYPE IF EXISTS "NftStakingPositionStatus" CASCADE;
DROP TYPE IF EXISTS "DaoVoteChoice" CASCADE;
DROP TYPE IF EXISTS "IdoWhitelistStatus" CASCADE;
DROP TYPE IF EXISTS "AirdropRecipientStatus" CASCADE;
DROP TYPE IF EXISTS "TokenPoolDex" CASCADE;
DROP TYPE IF EXISTS "TokenPoolStatus" CASCADE;
DROP TYPE IF EXISTS "LiquidityEventType" CASCADE;
DROP TYPE IF EXISTS "LiquidityEventStatus" CASCADE;
DROP TYPE IF EXISTS "TradeSide" CASCADE;
DROP TYPE IF EXISTS "TradeSource" CASCADE;
DROP TYPE IF EXISTS "ReferralCommissionSource" CASCADE;
