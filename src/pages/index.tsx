import { useEffect, useState, ChangeEvent } from 'react'
import parser from '@/parser/parser'
import { Buffer } from 'buffer'
import FileUpload from '@/components/FileUpload';
import TeamSelector from '@/components/TeamSelector';
import Dashboard from '@/components/Dashboard';

interface Player {
  player_id: number;
  first_name: string;
  last_name: string;
  common_name: string;
  overall: number;
  potential: number;
  preferred_position: string;
  birthdate: string;
  contract_expiry: number;
  wage: number;
  current_team: string;
  owner_team: string;
  [key: string]: any;
}

const toCsv = (data: Player[], keys?: string[]): string => {
  if (typeof keys === 'undefined') {
    keys = Array.from(Object.keys(data[0]))
  }

  const result = [
    keys.join(','),
    ...data.map(row => keys!.map(key => row[key] ?? '').join(','))
  ]

  return result.join('\n')
}

const dateToString = (fifaDate: number): string => {
  return new Date(new Date('15 October 1582').getTime() + fifaDate * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
}

const mapPos = (posId: number): string => ({
  '-1': '',
  0: 'GK',
  3: 'RB',
  4: 'RCB',
  5: 'CB',
  6: 'LCB',
  7: 'LB',
  9: 'RDM',
  10: 'CDM',
  11: 'LDM',
  12: 'RM',
  13: 'RCM',
  14: 'CM',
  15: 'LCM',
  16: 'LM',
  17: 'RAM',
  18: 'CAM',
  19: 'LAM',
  20: 'RF',
  22: 'LF',
  23: 'RW',
  24: 'RS',
  25: 'ST',
  26: 'LS',
  27: 'LW',
}[posId] || '')

const parseTraitBitmask = (bitmask: string, traitNames: string[]): string[] => bitmask.split('').reduce(
  (playstyles: string[], bitMask, index) => {
    if (bitMask === '1') {
      playstyles.push(traitNames[index])
    }
    return playstyles
  },
  []
)

const intToBitmask = (val: number, length: number): string => (new Uint32Array([val])[0] >>> 0).toString(2).padStart(length, '0')

const playstyles1 = [
  "Finesse Shot",
  "Chip Shot",
  "Power Shot",
  "Dead Ball",
  "Power Header",
  "Incisive Pass",
  "Pinged Pass",
  "Long Ball Pass",
  "Tiki Taka",
  "Whipped Cross",
  "Jockey",
  "Block",
  "Intercept",
  "Anticipate",
  "Slide Tackle",
  "Bruiser",
  "Technical",
  "Rapid",
  "Flair",
  "First Touch",
  "Trickster",
  "Press Proven",
  "Quick Step",
  "Relentless",
  "Trivela",
  "Acrobatic",
  "Long Throw",
  "Aerial",
  "Far Throw",
  "Footwork"
].reverse()
const playstyles2 = [
  'Cross Claimer',
  '1v1 Close Down',
  'Far Reach',
  'Quick Reflexes',
  'Long Shot Taker (CPU AI)',
  'Early Crosser (CPU AI)',
  'Solid Player',
  'Team Player',
  'One Club Player',
  'Injury Prone',
  'Leadership',
].reverse()

const getPlayStyles = (player: any): string => {
  const trait1Bitmask = intToBitmask(player.trait1, playstyles1.length)
  const trait2Bitmask = intToBitmask(player.trait2, playstyles2.length)

  const playstyles = [...parseTraitBitmask(trait1Bitmask, playstyles1),
  ...parseTraitBitmask(trait2Bitmask, playstyles2)]

  return playstyles.join('|')
}

const getPlayStylesPlus = (player: any): string => {
  const trait1Bitmask = intToBitmask(player.icontrait1, playstyles1.length)
  const trait2Bitmask = intToBitmask(player.icontrait2, playstyles2.length)

  const playstyles = [...parseTraitBitmask(trait1Bitmask, playstyles1),
  ...parseTraitBitmask(trait2Bitmask, playstyles2)]

  return playstyles.join('|')
}

const getPreferredPositions = (player: any): string => [
  mapPos(player.preferredposition1),
  mapPos(player.preferredposition2),
  mapPos(player.preferredposition3),
  mapPos(player.preferredposition4),
].filter(pos => pos.length > 0).sort().join('|')

const getContractExpiry = (player: any): string | number => player.teamid == 111592 ? '' : player.contractvaliduntil

const getAbilityStats = (player: any) => ({
  // GK
  gk_diving: player.gkdiving,
  gk_reflexes: player.gkreflexes,
  gk_kicking: player.gkkicking,
  gk_handling: player.gkhandling,
  gk_positioning: player.gkpositioning,

  // Attacking
  crossing: player.crossing,
  finishing: player.finishing,
  heading_accuracy: player.headingaccuracy,
  volleys: player.volleys,
  short_passing: player.shortpassing,

  // Ability
  dribbling: player.dribbling,
  curve: player.curve,
  freekick_accuracy: player.freekickaccuracy,
  long_passing: player.longpassing,
  ball_control: player.ballcontrol,

  // Movement
  acceleration: player.acceleration,
  sprint_speed: player.sprintspeed,
  agility: player.agility,
  reactions: player.reactions,
  balance: player.balance,

  // Power
  shot_power: player.shotpower,
  jumping: player.jumping,
  stamina: player.stamina,
  strength: player.strength,
  long_shots: player.longshots,

  // Mentality
  aggression: player.aggression,
  interceptions: player.interceptions,
  positioning: player.positioning,
  vision: player.vision,
  penalties: player.penalties,
  composure: player.composure,

  // Defending
  defensive_awareness: player.defensiveawareness,
  sliding_tackle: player.slidingtackle,
  standing_tackle: player.standingtackle,
})

const dbToPlayersList = async (
  data: any[],
  playerNamesFileContent: string,
): Promise<Player[]> => {
  const playerNamesByNameId = Object.fromEntries(
    playerNamesFileContent
      .replaceAll('\r', '')
      .split('\n')
      .slice(1)
      .map(row => row.split(','))
      .map(([nameid, _, name]) => ([nameid, name]))
  )

  const teamLinksByTeamId = Object.fromEntries(data[1].leagueteamlinks.map((teamLink: any) => [teamLink.teamid, teamLink]))
  const teamsByTeamId = Object.fromEntries(data[1].teams.map((team: any) => [team.teamid, team]))

  const playersTable = data[1].players.filter((player: any) => player.gender == 0)

  const playersByPlayerId = Object.fromEntries(playersTable.map((player: any) => [player.playerid, {
    player_id: player.playerid,
    first_name: playerNamesByNameId[player.firstnameid] ?? '',
    last_name: playerNamesByNameId[player.lastnameid] ?? '',
    common_name: playerNamesByNameId[player.commonnameid] ?? '',
    current_team: '',
    owner_team: '',
    overall: player.overallrating,
    potential: player.potential,
    birthdate: dateToString(player.birthdate),
    preferred_position: getPreferredPositions(player),
    playstyles: getPlayStyles(player),
    playstyles_plus: getPlayStylesPlus(player),
    contract_expiry: getContractExpiry(player),
    wage: '',
    skill_moves: player.skillmoves,
    weak_foot: player.weakfootabilitytypecode,
    height: player.height,
    ...getAbilityStats(player),
    international_reputation: player.internationalrep,
  }]))

  data[1].teamplayerlinks.forEach((teamPlayerLink: any) => {
    const player = playersByPlayerId[teamPlayerLink.playerid]
    const team = teamsByTeamId[teamPlayerLink.teamid]
    const teamLegueId = teamLinksByTeamId[teamPlayerLink.teamid]?.leagueid

    if (typeof player != 'undefined' && typeof team != 'undefined' && teamLegueId != 78) {
      player.current_team = team.teamname
      player.owner_team = team.teamname
    }
  })

  data[0].career_playercontract.forEach((careerPlayerContract: any) => {
    const player = playersByPlayerId[careerPlayerContract.playerid]

    if (typeof player != 'undefined') {
      player.wage = careerPlayerContract.wage
    }
  })

  data[1].playerloans.forEach((playerLoan: any) => {
    const player = playersByPlayerId[playerLoan.playerid]
    const ownerTeam = teamsByTeamId[playerLoan.teamidloanedfrom]

    if (typeof player != 'undefined' && typeof ownerTeam != 'undefined') {
      player.owner_team = ownerTeam.teamname
    }
  })

  return Object.values(playersByPlayerId)
}

import { saveData, loadData, clearAllData } from '@/utils/storage';

export default function Home() {
  const [dbMetaFileContent, setDbMetaFileContent] = useState<string | null>(null);
  const [playerNamesFileContent, setPlayerNamesFileContent] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false);

  // Dashboard State
  const [players, setPlayers] = useState<Player[]>([]);
  const [teams, setTeams] = useState<string[]>([]);
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);
  const [step, setStep] = useState<'upload' | 'select' | 'dashboard'>('upload');

  useEffect(() => {
    const fetchData = async () => {
      const response = await fetch('./fifa_ng_db-meta.xml')
      setDbMetaFileContent(await response.text())
    }
    fetchData()
  }, [])

  useEffect(() => {
    const fetchData = async () => {
      const response = await fetch('./playernames.csv')
      setPlayerNamesFileContent(await response.text())
    }
    fetchData()
  }, [])

  // Load saved state on mount
  useEffect(() => {
    const loadState = async () => {
      const savedPlayers = await loadData<Player[]>('players');
      const savedTeam = await loadData<string>('selectedTeam');
      const savedTeams = await loadData<string[]>('teams');

      if (savedPlayers && savedTeams) {
        setPlayers(savedPlayers);
        setTeams(savedTeams);
        if (savedTeam) {
          setSelectedTeam(savedTeam);
          setStep('dashboard');
        } else {
          setStep('select');
        }
      }
    };
    loadState();
  }, []);

  const handleFileSelect = async (file: File) => {
    if (file && dbMetaFileContent && playerNamesFileContent) {
      setIsLoading(true);
      try {
        const reader = new FileReader();
        reader.readAsArrayBuffer(file);
        reader.onload = async () => {
          const cmFileContentBuffer = new Uint8Array(reader.result as ArrayBuffer)

          const data = await parser.parseSave(
            cmFileContentBuffer,
            dbMetaFileContent
          )

          const parsedPlayers = await dbToPlayersList(data, playerNamesFileContent)

          // Extract unique teams
          const uniqueTeams = Array.from(new Set(parsedPlayers.map(p => p.current_team).filter(t => t !== ''))).sort();

          setPlayers(parsedPlayers);
          setTeams(uniqueTeams);

          // Save to IndexedDB
          await saveData('players', parsedPlayers);
          await saveData('teams', uniqueTeams);

          setIsLoading(false);
          setStep('select');
        }
      } catch (error) {
        console.error("Error parsing file:", error);
        alert("Failed to parse the file. Please make sure it's a valid Career Mode save.");
        setIsLoading(false);
      }
    }
  }

  const handleTeamSelect = async (team: string) => {
    setSelectedTeam(team);
    setStep('dashboard');
    await saveData('selectedTeam', team);
  };

  const handleUpdatePlayer = async (playerId: number, newName: string) => {
    const updatedPlayers = players.map(p =>
      p.player_id === playerId ? { ...p, common_name: newName } : p
    );
    setPlayers(updatedPlayers);
    await saveData('players', updatedPlayers);
  };

  const handleReset = async () => {
    await clearAllData();
    setPlayers([]);
    setTeams([]);
    setSelectedTeam(null);
    setStep('upload');
  };

  const teamPlayers = players.filter(p => p.current_team === selectedTeam || p.owner_team === selectedTeam);

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: step === 'dashboard' ? 'flex-start' : 'center',
      background: 'linear-gradient(to bottom right, #000000, #1a1a1a)',
      color: 'white',
      paddingTop: step === 'dashboard' ? '2rem' : '0'
    }}>
      {step === 'upload' && (
        <FileUpload onFileSelect={handleFileSelect} isLoading={isLoading} />
      )}

      {step === 'select' && (
        <TeamSelector teams={teams} onSelect={handleTeamSelect} />
      )}

      {step === 'dashboard' && selectedTeam && (
        <Dashboard
          teamName={selectedTeam}
          players={teamPlayers}
          onUpdatePlayer={handleUpdatePlayer}
          onReset={handleReset}
        />
      )}
    </div>
  );
}
