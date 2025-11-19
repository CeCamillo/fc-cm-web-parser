import React, { useState, useMemo } from 'react';
import styles from '@/styles/Dashboard.module.css';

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
  [key: string]: any;
}

interface DashboardProps {
  teamName: string;
  players: Player[];
  onUpdatePlayer: (playerId: number, newName: string) => void;
  onReset: () => void;
}

const Dashboard: React.FC<DashboardProps> = ({ teamName, players, onUpdatePlayer, onReset }) => {
  const [sortField, setSortField] = useState<keyof Player>('overall');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editValue, setEditValue] = useState('');

  const sortedPlayers = useMemo(() => {
    return [...players].sort((a, b) => {
      const aValue = a[sortField];
      const bValue = b[sortField];

      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [players, sortField, sortDirection]);

  const handleSort = (field: keyof Player) => {
    if (field === sortField) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const startEditing = (player: Player) => {
    setEditingId(player.player_id);
    setEditValue(player.common_name || `${player.first_name} ${player.last_name}`);
  };

  const saveEdit = (playerId: number) => {
    if (editValue.trim()) {
      onUpdatePlayer(playerId, editValue.trim());
    }
    setEditingId(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent, playerId: number) => {
    if (e.key === 'Enter') {
      saveEdit(playerId);
    } else if (e.key === 'Escape') {
      setEditingId(null);
    }
  };

  const getRatingClass = (rating: number) => {
    if (rating >= 80) return styles.ratingHigh;
    if (rating >= 70) return styles.ratingMed;
    return styles.ratingLow;
  };

  const avgOverall = Math.round(players.reduce((acc, p) => acc + p.overall, 0) / players.length);
  const avgAge = (players.reduce((acc, p) => {
    const birthYear = new Date(p.birthdate).getFullYear();
    // Assuming current year is roughly 2024/2025 for FC 25 context, but let's just use a fixed reference or current date
    const age = new Date().getFullYear() - birthYear;
    return acc + age;
  }, 0) / players.length).toFixed(1);

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.teamName}>{teamName}</h1>
          <div className={styles.stats}>
            <div className={styles.statItem}>
              <span className={styles.statValue}>{players.length}</span>
              <span className={styles.statLabel}>Players</span>
            </div>
            <div className={styles.statItem}>
              <span className={styles.statValue}>{avgOverall}</span>
              <span className={styles.statLabel}>Avg OVR</span>
            </div>
            <div className={styles.statItem}>
              <span className={styles.statValue}>{avgAge}</span>
              <span className={styles.statLabel}>Avg Age</span>
            </div>
          </div>
        </div>
        <button onClick={onReset} className={styles.resetButton}>
          Upload New Save
        </button>
      </header>

      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th onClick={() => handleSort('overall')}>OVR</th>
              <th onClick={() => handleSort('common_name')}>Name</th>
              <th onClick={() => handleSort('preferred_position')}>Pos</th>
              <th onClick={() => handleSort('potential')}>POT</th>
              <th onClick={() => handleSort('birthdate')}>Age</th>
              <th onClick={() => handleSort('contract_expiry')}>Contract</th>
            </tr>
          </thead>
          <tbody>
            {sortedPlayers.map((player) => {
              const age = new Date().getFullYear() - new Date(player.birthdate).getFullYear();
              const name = player.common_name || `${player.first_name} ${player.last_name}`;
              const isEditing = editingId === player.player_id;

              return (
                <tr key={player.player_id}>
                  <td>
                    <span className={`${styles.rating} ${getRatingClass(player.overall)}`}>
                      {player.overall}
                    </span>
                  </td>
                  <td>
                    {isEditing ? (
                      <input
                        type="text"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onBlur={() => saveEdit(player.player_id)}
                        onKeyDown={(e) => handleKeyDown(e, player.player_id)}
                        className={styles.editInput}
                        autoFocus
                      />
                    ) : (
                      <div className={styles.nameWrapper} onClick={() => startEditing(player)}>
                        <span className={styles.name}>{name || <span className={styles.emptyName}>Unknown Player</span>}</span>
                        <svg className={styles.editIcon} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                        </svg>
                      </div>
                    )}
                  </td>
                  <td>
                    <span className={styles.position}>{player.preferred_position.split('|')[0]}</span>
                  </td>
                  <td>
                    <span className={styles.potential}>{player.potential}</span>
                  </td>
                  <td>{age}</td>
                  <td>{player.contract_expiry}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Dashboard;
