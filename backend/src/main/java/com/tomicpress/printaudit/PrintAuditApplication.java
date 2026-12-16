package com.tomicpress.printaudit;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class PrintAuditApplication {
    public static void main(String[] args) {
        SpringApplication.run(PrintAuditApplication.class, args);
    }
}
