import { Body, Controller, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { Public, SignInService } from '@nestjs/authentication';
import { SignInDto, SignUpDto } from './auth.dto.js';
import { CredentialsService } from './credentials.service.js';

@Public()
@Controller('auth')
export class AuthController {
    constructor(
        private readonly credentialsService: CredentialsService,
        private readonly signInService: SignInService,
    ) {}

    @Post('sign-up')
    async signUp(@Body() body: SignUpDto) {
        const user = await this.credentialsService.register(body.username, body.nama, body.password);
        //signin() creates the session and set the login cooki on the response
        await this.signInService.signIn(user.id, { method: 'password' });
        return user;
    }

    @Post('sign-in')
    @HttpCode(200)
    async signIn(@Body() body: SignInDto) {
        const user = await this.credentialsService.verify(body.username, body.password);
        if (!user) {
            throw new UnauthorizedException('Username atau password tidak valid');
        }
        await this.signInService.signIn(user.id, { method: 'password' });
        return user;
    }

    @Post('sign-out')
    @HttpCode(204)
    async signOut() {
        if (!(await this.signInService.signOut())) {
            throw new UnauthorizedException();
        }
    }
}