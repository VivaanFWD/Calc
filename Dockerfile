# Use official PHP image
FROM php:8.2-cli

# Set working directory inside the container
WORKDIR /var/www/html

# Copy your PHP files into the container
COPY . .

# Expose the port that Render uses (default: 10000)
EXPOSE 10000

# Start the built-in PHP server
CMD ["php", "-S", "0.0.0.0:10000"]
