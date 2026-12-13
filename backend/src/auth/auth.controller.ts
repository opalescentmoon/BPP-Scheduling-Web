import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';
import { Role, type User } from '../users/user.js';
import { SignInDto, SignUpDto, VerifySudoDto } from './auth.dto.js';
import { AuthService } from './auth.service.js';
import type {
  AuthenticatedRequest,
  SudoSessionResponse,
} from './auth.types.js';
import { CredentialsService } from './credentials.service.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { Public } from './decorators/public.decorator.js';
import { Roles } from './decorators/roles.decorator.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly credentialsService: CredentialsService,
    private readonly authService: AuthService,
  ) {}

  @Public()
  @Post('sign-up')
  async signUp(
    @Body() body: SignUpDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.credentialsService.register({
      username: body.username,
      nik: body.nik,
      email: body.email,
      nama: body.nama,
      password: body.password,
      jenisProfesi: body.jenisProfesi,
      bidangKeahlian: body.bidangKeahlian,
    });
    const accessToken = await this.authService.issueAccessToken(user);
    this.authService.setAuthCookie(res, accessToken);
    return { user, accessToken };
  }

  @Public()
  @Post('sign-in')
  @HttpCode(200)
  async signIn(
    @Body() body: SignInDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.credentialsService.verify(
      body.username,
      body.password,
    );
    if (!user) {
      throw new UnauthorizedException('Username atau password tidak valid');
    }
    const accessToken = await this.authService.issueAccessToken(user);
    this.authService.setAuthCookie(res, accessToken);
    return { user, accessToken };
  }

  @Post('sign-out')
  @HttpCode(204)
  signOut(
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): void {
    this.authService.revokeToken(req.authToken);
    this.authService.clearAuthCookie(res);
    this.authService.clearSudoCookie(res);
  }

  @Roles(Role.ADMIN)
  @Post('verify-sudo')
  @HttpCode(200)
  async verifySudo(
    @CurrentUser() user: User,
    @Body() body: VerifySudoDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SudoSessionResponse> {
    const isValid = await this.credentialsService.verifyPasswordForUser(
      user.id,
      body.password,
    );
    if (!isValid) {
      throw new BadRequestException('Password Admin saat ini tidak valid');
    }
    const sudoSession = await this.authService.issueSudoToken(user);
    this.authService.setSudoCookie(res, sudoSession.sudoToken);
    return sudoSession;
  }

  @Get('me')
  me(@CurrentUser() user: User): User {
    return user;
  }
}

