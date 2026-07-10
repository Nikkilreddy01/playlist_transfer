import { Injectable, NotFoundException } from '@nestjs/common';
import { User } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  create(data: { email: string; name?: string; avatarUrl?: string }): Promise<User> {
    return this.prisma.user.create({ data });
  }

  async withConnectedAccounts(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      include: { connectedAccounts: true },
    });
  }
}
