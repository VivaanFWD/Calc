FROM php:8.2-apache

WORKDIR /var/www/html

COPY index.html Calculate.php style.css app.js /var/www/html/
COPY apache-security.conf /etc/apache2/conf-available/calc-security.conf

RUN a2enmod headers && a2enconf calc-security

EXPOSE 80
