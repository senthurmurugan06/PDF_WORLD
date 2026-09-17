// ============================================================
// PDFWorld Multi-Tenant - Team Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import { Team, CreateTeamRequest } from './types';

export class TeamService {
  private teams: Map<string, Team> = new Map();

  async createTeam(request: CreateTeamRequest): Promise<Team> {
    const id = uuidv4();

    const team: Team = {
      id,
      organizationId: request.organizationId,
      name: request.name,
      description: request.description,
      leaderId: request.leaderId,
      memberIds: request.memberIds || [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.teams.set(id, team);
    return team;
  }

  async getTeam(id: string): Promise<Team | undefined> {
    return this.teams.get(id);
  }

  async getTeamsByOrganization(organizationId: string): Promise<Team[]> {
    return Array.from(this.teams.values()).filter(
      (team) => team.organizationId === organizationId
    );
  }

  async updateTeam(
    id: string,
    updates: Partial<Team>
  ): Promise<Team | undefined> {
    const team = this.teams.get(id);
    if (!team) return undefined;

    const updated: Team = {
      ...team,
      ...updates,
      updatedAt: new Date(),
    };

    this.teams.set(id, updated);
    return updated;
  }

  async deleteTeam(id: string): Promise<boolean> {
    return this.teams.delete(id);
  }

  async addMember(teamId: string, userId: string): Promise<boolean> {
    const team = this.teams.get(teamId);
    if (!team) return false;

    if (!team.memberIds.includes(userId)) {
      team.memberIds.push(userId);
      team.updatedAt = new Date();
    }

    return true;
  }

  async removeMember(teamId: string, userId: string): Promise<boolean> {
    const team = this.teams.get(teamId);
    if (!team) return false;

    team.memberIds = team.memberIds.filter((id) => id !== userId);
    team.updatedAt = new Date();
    return true;
  }

  async isMember(teamId: string, userId: string): Promise<boolean> {
    const team = this.teams.get(teamId);
    return team?.memberIds.includes(userId) || false;
  }

  async isLeader(teamId: string, userId: string): Promise<boolean> {
    const team = this.teams.get(teamId);
    return team?.leaderId === userId;
  }

  async getMemberCount(teamId: string): Promise<number> {
    const team = this.teams.get(teamId);
    return team?.memberIds.length || 0;
  }

  async getTeamStats(organizationId: string): Promise<{
    totalTeams: number;
    totalMembers: number;
    averageTeamSize: number;
  }> {
    const teams = await this.getTeamsByOrganization(organizationId);
    const totalMembers = teams.reduce(
      (sum, team) => sum + team.memberIds.length,
      0
    );

    return {
      totalTeams: teams.length,
      totalMembers,
      averageTeamSize:
        teams.length > 0 ? Math.round(totalMembers / teams.length) : 0,
    };
  }

  async listTeams(
    organizationId: string,
    limit?: number,
    offset?: number
  ): Promise<Team[]> {
    let teams = await this.getTeamsByOrganization(organizationId);

    if (offset !== undefined) {
      teams = teams.slice(offset, offset + (limit || 10));
    } else if (limit) {
      teams = teams.slice(0, limit);
    }

    return teams;
  }
}

export const teamService = new TeamService();
