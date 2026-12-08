// Sinh báo cáo Allure HTML từ allure-results/ sang allure-report/
import { execSync } from 'child_process';

execSync('npx allure generate allure-results --clean -o allure-report', { stdio: 'inherit' });
